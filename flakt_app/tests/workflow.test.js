'use strict';
/** Parcours complet Tâche 1 sur une base en mémoire avec horloge figée. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { ouvrirBase } = require('../src/db/database');
const horloge = require('../src/domain/horloge');
const dossiers = require('../src/domain/dossiers.service');
const materiel = require('../src/domain/materiel.service');
const investissements = require('../src/domain/investissements.service');
const relances = require('../src/domain/relances.service');
const depot = require('../src/domain/depot');
const { creerUtilisateur, trouverUtilisateur } = require('../src/profil/utilisateurs');
const { ErreurMetier, ErreurValidation } = require('../src/domain/erreurs');

function contexte() {
  const db = ouvrirBase(':memory:');
  const u = (nom, role) => trouverUtilisateur(db, creerUtilisateur(db, { nom, email: `${nom.toLowerCase()}@flaktgroup.com`, role }));
  return { db, rh: u('Rh', 'RH'), it: u('It', 'IT'), manager: u('Manager', 'MANAGER') };
}

const DEMANDE = {
  prenom: 'Élodie', nom: "D'Arcy-Lefèvre", poste: 'Ingénieure', departement: 'R&D', site: 'Lyon',
  pays_code: 'FR', date_arrivee: '2026-12-10', kit: ['PC_PORTABLE', 'LICENCE'],
};

test.beforeEach(() => horloge.figer('2026-12-03T09:00:00Z')); // jeudi
test.afterEach(() => horloge.liberer());

test('parcours nominal complet avec pause investissement', () => {
  const { db, rh, it, manager } = contexte();
  const { id, reference } = dossiers.creerDossier(db, DEMANDE, rh);
  assert.equal(reference, 'ONB-2026-0001');
  let d = depot.lireDossierBrut(db, id);
  assert.equal(d.statut, 'DEMANDE_CREEE');
  assert.equal(d.fuseau, 'Europe/Paris', 'fuseau déduit du pays');
  assert.equal(d.langue, 'fr', 'langue déduite du pays');

  // RH ne peut pas démarrer la vérification ; raison explicite
  assert.throws(() => dossiers.executerTransition(db, id, 'DEMARRER_VERIF', {}, rh), /Réservé aux profils/);
  dossiers.executerTransition(db, id, 'DEMARRER_VERIF', {}, it);
  d = depot.lireDossierBrut(db, id);
  assert.equal(d.statut, 'VERIF_MATERIEL');
  assert.equal(d.responsable_it_id, it.id);

  // Création du compte bloquée tant que le matériel n'est pas résolu
  assert.throws(() => dossiers.executerTransition(db, id, 'CREER_COMPTE', { identifiant: 'elodie.d', email: 'elodie.d@flaktgroup.com' }, it), /non résolu/);

  const [pc, licence] = depot.lireLignes(db, id);
  materiel.majStatutLigne(db, id, pc.id, { statut: 'DISPONIBLE' }, it);
  materiel.majStatutLigne(db, id, licence.id, { statut: 'A_COMMANDER' }, it);

  // Demande d'investissement → pause automatique
  const inv = investissements.creerDemandeInvestissement(db, id, { ligne_ids: [licence.id], justification: 'Licence indispensable pour le poste.' }, it);
  d = depot.lireDossierBrut(db, id);
  assert.equal(d.statut, 'EN_PAUSE');
  assert.equal(d.sous_etape, 'ATTENTE_INVESTISSEMENT');
  assert.equal(d.statut_avant_pause, 'VERIF_MATERIEL');
  // Ligne verrouillée tant que la décision n'est pas prise
  assert.throws(() => materiel.majStatutLigne(db, id, licence.id, { statut: 'DISPONIBLE' }, it), /en attente de décision/);
  // Reprise bloquée tant que l'investissement est en attente
  assert.throws(() => dossiers.executerTransition(db, id, 'REPRENDRE', {}, it), /en attente de décision/);
  // IT ne décide pas
  assert.throws(() => investissements.deciderInvestissement(db, inv.id, { decision: 'APPROUVEE' }, it), /réservée/);
  investissements.deciderInvestissement(db, inv.id, { decision: 'APPROUVEE' }, manager);
  assert.equal(depot.lireLignes(db, id)[1].statut, 'COMMANDE');

  dossiers.executerTransition(db, id, 'REPRENDRE', {}, it);
  d = depot.lireDossierBrut(db, id);
  assert.equal(d.statut, 'VERIF_MATERIEL');
  assert.equal(d.sous_etape, 'MATERIEL_OK');

  // Création du compte : contrôle du domaine e-mail
  assert.throws(() => dossiers.executerTransition(db, id, 'CREER_COMPTE', { identifiant: 'elodie.darcy', email: 'x@gmail.com' }, it), ErreurValidation);
  assert.equal(dossiers.proposerIdentifiant(db, 'Élodie', "D'Arcy-Lefèvre"), 'elodie.d-arcy-lefevre');
  dossiers.executerTransition(db, id, 'CREER_COMPTE', { identifiant: 'elodie.darcy', email: 'elodie.darcy@flaktgroup.com' }, it);
  assert.equal(depot.lireDossierBrut(db, id).statut, 'COMPTE_CREE');

  // Activation : il faut d'abord envoyer les accès, puis attendre la date d'arrivée
  assert.throws(() => dossiers.executerTransition(db, id, 'ACTIVER', {}, it), /envoi des accès/);
  dossiers.executerTransition(db, id, 'ENVOYER_ACCES', {}, it);
  assert.throws(() => dossiers.executerTransition(db, id, 'ACTIVER', {}, it), /à partir de la date d’arrivée/);
  horloge.figer('2026-12-10T08:00:00Z');
  dossiers.executerTransition(db, id, 'ACTIVER', {}, it);
  assert.equal(depot.lireDossierBrut(db, id).statut, 'ACTIF');
  dossiers.executerTransition(db, id, 'CLOTURER', {}, rh);
  d = depot.lireDossierBrut(db, id);
  assert.equal(d.statut, 'CLOTURE');
  assert.equal(d.sous_etape, 'TERMINE');

  // Lecture seule après clôture
  const complet = dossiers.lireDossierComplet(db, id, rh);
  assert.equal(complet.actions.length, 0);
  assert.equal(complet.droits.materiel.autorise, false);
  assert.equal(complet.droits.relance.autorise, false);

  // Historique complet et ordonné
  const types = complet.historique.map((h) => h.type).reverse();
  assert.equal(types[0], 'CREATION');
  assert.equal(types.filter((t) => t === 'TRANSITION').length, 7, 'démarrage, pause auto, reprise, compte, accès, activation, clôture');
  assert.ok(types.includes('INVESTISSEMENT'));
});

test('validation de la demande : messages par champ', () => {
  const { db, rh } = contexte();
  try {
    dossiers.creerDossier(db, { prenom: '', nom: 'X1', pays_code: 'ZZ', date_arrivee: '2026-12-05', kit: [] }, rh);
    assert.fail('aurait dû échouer');
  } catch (e) {
    assert.ok(e instanceof ErreurValidation);
    for (const champ of ['prenom', 'nom', 'poste', 'departement', 'site', 'pays_code', 'kit']) assert.ok(e.erreurs[champ], champ);
    assert.match(e.erreurs.date_arrivee, /jour ouvré/); // samedi
  }
  assert.throws(() => dossiers.creerDossier(db, { ...DEMANDE, date_arrivee: '2026-12-01' }, rh), (e) => /passé/.test(e.erreurs.date_arrivee));
});

test('droits : seule la RH (ou admin) crée une demande', () => {
  const { db, it } = contexte();
  assert.throws(() => dossiers.creerDossier(db, DEMANDE, it), (e) => e instanceof ErreurMetier && e.status === 403);
});

test('pause manuelle puis reprise vers le statut d’origine', () => {
  const { db, rh, it } = contexte();
  const { id } = dossiers.creerDossier(db, DEMANDE, rh);
  assert.throws(() => dossiers.executerTransition(db, id, 'METTRE_EN_PAUSE', { sous_etape: 'ATTENTE_INFO_RH', motif: 'court' }, it), ErreurValidation);
  dossiers.executerTransition(db, id, 'METTRE_EN_PAUSE', { sous_etape: 'ATTENTE_INFO_RH', motif: 'Site de rattachement à confirmer' }, it);
  const complet = dossiers.lireDossierComplet(db, id, rh);
  assert.equal(complet.droits.modifier.autorise, true, 'RH peut compléter la fiche pendant la pause');
  assert.equal(dossiers.modifierDossier(db, id, { ...DEMANDE, site: 'Lyon Part-Dieu' }, rh).startsWith('Fiche mise à jour'), true);
  dossiers.executerTransition(db, id, 'REPRENDRE', {}, rh);
  const d = depot.lireDossierBrut(db, id);
  assert.equal(d.statut, 'DEMANDE_CREEE');
  assert.equal(d.motif_pause, null);
});

test('délais en jours ouvrés et indicateurs', () => {
  const { db, rh } = contexte();
  horloge.figer('2026-11-26T09:00:00Z'); // jeudi précédent
  const { id } = dossiers.creerDossier(db, DEMANDE, rh);
  horloge.figer('2026-12-03T09:00:00Z');
  const d = dossiers.lireDossierComplet(db, id, rh).dossier;
  assert.equal(d.delais.joursDepuisCreation, 5);
  assert.equal(d.delais.joursDansStatut, 5);
  assert.equal(d.delais.sla, 1);
  assert.equal(d.delais.indicateur.code, 'RETARD');
  assert.equal(d.delais.depassement, 4);
  assert.equal(d.delais.joursAvantArrivee, 5);
  assert.match(d.delais.indicateur.libelle, /En retard de 4/);
});

test('relances : une par jour ouvré, échéance à +2 j. ouvrés', () => {
  const { db, rh, it } = contexte();
  horloge.figer('2026-12-04T09:00:00Z'); // vendredi
  const { id } = dossiers.creerDossier(db, DEMANDE, rh);
  relances.creerRelance(db, id, { message: 'Merci de prendre en charge' }, rh);
  const [r] = depot.lireRelances(db, id);
  assert.equal(r.destinataire_role, 'IT', 'destinataire suggéré selon le statut');
  assert.equal(r.echeance, '2026-12-08'); // vendredi + 2 j. ouvrés = mardi
  assert.throws(() => relances.creerRelance(db, id, { message: 'Encore ?' }, rh), /Prochaine relance possible/);
  horloge.figer('2026-12-07T09:00:00Z'); // lundi
  relances.creerRelance(db, id, { message: 'Relance du lundi', destinataire_role: 'IT' }, it);
  assert.equal(depot.lireRelances(db, id).length, 2);
});

test('annulation : motif requis et investissements en attente annulés', () => {
  const { db, rh, it } = contexte();
  const { id } = dossiers.creerDossier(db, DEMANDE, rh);
  dossiers.executerTransition(db, id, 'DEMARRER_VERIF', {}, it);
  const licence = depot.lireLignes(db, id)[1];
  materiel.majStatutLigne(db, id, licence.id, { statut: 'A_COMMANDER' }, it);
  investissements.creerDemandeInvestissement(db, id, { ligne_ids: [licence.id], justification: 'Justification suffisante ici.' }, it);
  assert.throws(() => dossiers.executerTransition(db, id, 'ANNULER', { motif: 'non' }, rh), ErreurValidation);
  dossiers.executerTransition(db, id, 'ANNULER', { motif: 'Le candidat a renoncé au poste.' }, rh);
  assert.equal(depot.lireDossierBrut(db, id).sous_etape, 'ANNULE');
  assert.equal(depot.lireInvestissements(db, id)[0].statut, 'ANNULEE');
});

test('transaction : rien n’est écrit si une étape échoue', () => {
  const { db, rh, it } = contexte();
  const { id } = dossiers.creerDossier(db, DEMANDE, rh);
  dossiers.executerTransition(db, id, 'DEMARRER_VERIF', {}, it);
  const avant = db.prepare('SELECT COUNT(*) AS n FROM historique').get().n;
  assert.throws(() => investissements.creerDemandeInvestissement(db, id, { ligne_ids: [], justification: 'x' }, it));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM historique').get().n, avant);
});
