'use strict';
/**
 * Demandes d'investissement.
 *  - Tâche 1 : CRÉATION de la demande depuis la vérification du matériel
 *              (met le dossier EN_PAUSE / ATTENTE_INVESTISSEMENT).
 *  - Tâche 2 : VALIDATION et SUIVI. `deciderInvestissement()` est le point
 *              d'entrée prévu ; il est déjà exposé (UI provisoire + API JSON)
 *              pour que le parcours Tâche 1 soit testable de bout en bout.
 */
const horloge = require('./horloge');
const depot = require('./depot');
const { transaction } = require('../db/database');
const { journaliser } = require('./historique');
const { STATUTS_INVESTISSEMENT } = require('./statuts');
const { resumeMateriel } = require('./materiel.service');
const { ErreurMetier, ErreurValidation, ErreurIntrouvable } = require('./erreurs');
const { aRole, libellesRoles } = require('../profil/utilisateurs');

const ROLES_DEMANDE = ['IT', 'ADMIN'];
const ROLES_DECISION = ['MANAGER', 'ADMIN'];

/** Peut-on créer une demande d'investissement ? → { autorise, raison } */
function evaluerDemande(dossier, lignes, acteur) {
  const enPauseInvest = dossier.statut === 'EN_PAUSE' && dossier.sous_etape === 'ATTENTE_INVESTISSEMENT';
  if (dossier.statut !== 'VERIF_MATERIEL' && !enPauseInvest) {
    return { autorise: false, raison: 'Une demande d’investissement se fait pendant la vérification du matériel.' };
  }
  if (!aRole(acteur, ROLES_DEMANDE)) return { autorise: false, raison: `Réservé aux profils : ${libellesRoles(ROLES_DEMANDE)}.` };
  if (resumeMateriel(lignes).aCommander.length === 0) {
    return { autorise: false, raison: 'Aucun équipement au statut « À commander » sans demande associée. Passez d’abord une ligne à ce statut.' };
  }
  return { autorise: true, raison: '' };
}

function creerDemandeInvestissement(db, dossierId, donnees, acteur) {
  return transaction(db, () => {
    const dossier = depot.lireDossierBrut(db, dossierId);
    const lignes = depot.lireLignes(db, dossier.id);
    const droit = evaluerDemande(dossier, lignes, acteur);
    if (!droit.autorise) throw new ErreurMetier(droit.raison, 403);

    const idsDemandes = [].concat(donnees.ligne_ids || []).map(Number);
    const eligibles = resumeMateriel(lignes).aCommander;
    const choisies = eligibles.filter((l) => idsDemandes.includes(l.id));
    const erreurs = {};
    if (choisies.length === 0) erreurs.ligne_ids = 'Cochez au moins un équipement à commander.';
    const justification = String(donnees.justification || '').trim();
    if (justification.length < 15) erreurs.justification = 'Justifiez la demande (15 caractères minimum).';
    if (justification.length > 1000) erreurs.justification = 'La justification ne doit pas dépasser 1 000 caractères.';
    const montantCalcule = choisies.reduce((s, l) => s + (l.cout_estime || 0) * l.quantite, 0);
    const montantSaisi = donnees.montant_estime === undefined || donnees.montant_estime === '' ? montantCalcule : Number(String(donnees.montant_estime).replace(',', '.'));
    if (!Number.isFinite(montantSaisi) || montantSaisi < 0) erreurs.montant_estime = 'Le montant doit être un nombre positif.';
    if (Object.keys(erreurs).length) throw new ErreurValidation(erreurs, donnees);

    const maintenant = horloge.maintenantIso();
    const reference = depot.prochaineReference(db, 'demandes_investissement', 'INV');
    const r = db.prepare(`INSERT INTO demandes_investissement
        (reference, dossier_id, montant_estime, justification, demandeur_id, cree_le, maj_le)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(reference, dossier.id, montantSaisi, justification, acteur.id, maintenant, maintenant);
    const invId = Number(r.lastInsertRowid);
    const lier = db.prepare('UPDATE lignes_materiel SET investissement_id = ?, maj_le = ? WHERE id = ?');
    choisies.forEach((l) => lier.run(invId, maintenant, l.id));

    journaliser(db, {
      dossierId: dossier.id, acteurId: acteur.id, type: 'INVESTISSEMENT',
      message: `Demande d’investissement ${reference} créée (${formaterMontant(montantSaisi)}) pour : ${choisies.map((l) => l.libelle).join(', ')}`,
      details: { investissementId: invId, reference, lignes: choisies.map((l) => l.id), montant: montantSaisi },
    });
    if (dossier.statut !== 'EN_PAUSE') {
      depot.changerStatut(db, dossier, {
        statut: 'EN_PAUSE', sousEtape: 'ATTENTE_INVESTISSEMENT', acteur,
        extra: { statut_avant_pause: dossier.statut, motif_pause: `Investissement ${reference} en attente de validation` },
        message: `Mise en pause automatique : attente de validation de ${reference}`,
      });
    }
    return { id: invId, reference };
  });
}

/**
 * Décision sur une demande (APPROUVEE | REFUSEE). Point d'entrée Tâche 2.
 * Approuvée → lignes « Commandé » ; refusée → lignes « Indisponible » (l'IT
 * cherche une alternative). Le dossier reste en pause : l'IT le reprend.
 */
function deciderInvestissement(db, invId, { decision, commentaire = '', ref_suivi_externe = '' }, acteur) {
  return transaction(db, () => {
    const inv = db.prepare('SELECT * FROM demandes_investissement WHERE id = ?').get(Number(invId));
    if (!inv) throw new ErreurIntrouvable('Demande d’investissement introuvable.');
    if (!aRole(acteur, ROLES_DECISION)) throw new ErreurMetier(`Décision réservée aux profils : ${libellesRoles(ROLES_DECISION)}.`, 403);
    if (!STATUTS_INVESTISSEMENT[inv.statut].enAttente) throw new ErreurMetier(`La demande ${inv.reference} a déjà été traitée (${STATUTS_INVESTISSEMENT[inv.statut].libelle}).`, 409);
    if (!['APPROUVEE', 'REFUSEE'].includes(decision)) throw new ErreurValidation({ decision: 'Choisissez « Approuver » ou « Refuser ».' }, { decision });
    const com = String(commentaire || '').trim();
    if (decision === 'REFUSEE' && com.length < 5) throw new ErreurValidation({ commentaire: 'Expliquez le motif du refus (5 caractères minimum).' }, { decision, commentaire });

    const maintenant = horloge.maintenantIso();
    db.prepare(`UPDATE demandes_investissement SET statut = ?, valideur_id = ?, commentaire_decision = ?,
        ref_suivi_externe = ?, decide_le = ?, maj_le = ? WHERE id = ?`)
      .run(decision, acteur.id, com || null, String(ref_suivi_externe || '').trim() || null, maintenant, maintenant, inv.id);
    db.prepare('UPDATE lignes_materiel SET statut = ?, maj_le = ? WHERE investissement_id = ?')
      .run(decision === 'APPROUVEE' ? 'COMMANDE' : 'INDISPONIBLE', maintenant, inv.id);
    journaliser(db, {
      dossierId: inv.dossier_id, acteurId: acteur.id, type: 'INVESTISSEMENT',
      message: decision === 'APPROUVEE'
        ? `${inv.reference} approuvée : matériel passé à « Commandé ». Le dossier peut être repris.`
        : `${inv.reference} refusée (${com}) : matériel passé à « Indisponible », une alternative est nécessaire.`,
      details: { investissementId: inv.id, decision },
    });
    depot.toucher(db, inv.dossier_id);
    return `${inv.reference} : ${STATUTS_INVESTISSEMENT[decision].libelle.toLowerCase()}.`;
  });
}

/** Annule les demandes en attente d'un dossier (utilisé lors de l'annulation du dossier). */
function annulerDemandesEnAttente(db, dossierId) {
  const maintenant = horloge.maintenantIso();
  return db.prepare(`UPDATE demandes_investissement SET statut = 'ANNULEE', maj_le = ?
      WHERE dossier_id = ? AND statut IN ('SOUMISE','EN_VALIDATION')`).run(maintenant, dossierId).changes;
}

function listerInvestissements(db, { statut } = {}) {
  const base = `SELECT i.*, d.reference AS dossier_reference, d.prenom || ' ' || d.nom AS collaborateur,
      dem.nom AS demandeur_nom, val.nom AS valideur_nom
    FROM demandes_investissement i JOIN dossiers d ON d.id = i.dossier_id
    JOIN utilisateurs dem ON dem.id = i.demandeur_id LEFT JOIN utilisateurs val ON val.id = i.valideur_id`;
  const rows = statut ? db.prepare(`${base} WHERE i.statut = ? ORDER BY i.cree_le`).all(statut) : db.prepare(`${base} ORDER BY i.cree_le DESC`).all();
  return rows.map((r) => ({ ...r }));
}

function formaterMontant(v, devise = 'EUR') {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: devise, maximumFractionDigits: 0 }).format(v);
}

module.exports = {
  ROLES_DEMANDE, ROLES_DECISION, evaluerDemande, creerDemandeInvestissement, deciderInvestissement,
  annulerDemandesEnAttente, listerInvestissements, formaterMontant,
};
