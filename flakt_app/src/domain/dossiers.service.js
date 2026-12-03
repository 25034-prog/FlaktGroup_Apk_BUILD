'use strict';
/**
 * Service métier principal de la Tâche 1 : dossiers d'arrivée.
 * Indépendant du HTTP : chaque fonction reçoit `db` et l'`acteur` (utilisateur).
 */
const horloge = require('./horloge');
const depot = require('./depot');
const { transaction } = require('../db/database');
const { journaliser, lireHistorique } = require('./historique');
const { STATUTS, PARCOURS, TRANSITIONS, PAUSES_MANUELLES, STATUTS_INVESTISSEMENT, libelleSousEtape } = require('./statuts');
const ref = require('./referentiels');
const jo = require('./joursOuvres');
const materiel = require('./materiel.service');
const investissements = require('./investissements.service');
const relances = require('./relances.service');
const { ErreurMetier, ErreurValidation } = require('./erreurs');
const { aRole, libellesRoles, trouverUtilisateur } = require('../profil/utilisateurs');

const ROLES_CREATION = ['RH', 'ADMIN'];
const DOMAINE_EMAIL = 'flaktgroup.com';
const RE_NOM = /^[\p{L}][\p{L}\p{M} '’-]{0,59}$/u;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RE_IDENTIFIANT = /^[a-z][a-z0-9.-]{2,39}$/;

// ---------------------------------------------------------------------------
// Validation des données du formulaire « demande de création de compte »
// ---------------------------------------------------------------------------
function validerDonneesDossier(db, donnees, { dateArriveeActuelle = null } = {}) {
  const v = {};
  const e = {};
  const txt = (k) => String(donnees[k] ?? '').trim();

  v.prenom = txt('prenom');
  if (!v.prenom) e.prenom = 'Indiquez le prénom du collaborateur.';
  else if (!RE_NOM.test(v.prenom)) e.prenom = 'Le prénom ne doit contenir que des lettres, espaces, apostrophes ou tirets (60 max.).';
  v.nom = txt('nom');
  if (!v.nom) e.nom = 'Indiquez le nom du collaborateur.';
  else if (!RE_NOM.test(v.nom)) e.nom = 'Le nom ne doit contenir que des lettres, espaces, apostrophes ou tirets (60 max.).';
  v.email_perso = txt('email_perso');
  if (v.email_perso && !RE_EMAIL.test(v.email_perso)) e.email_perso = 'Adresse e-mail invalide (exemple : prenom.nom@exemple.com).';
  for (const [k, lib] of [['poste', 'le poste'], ['departement', 'le département'], ['site', 'le site de rattachement']]) {
    v[k] = txt(k);
    if (!v[k]) e[k] = `Indiquez ${lib}.`;
    else if (v[k].length > 80) e[k] = '80 caractères maximum.';
  }
  v.pays_code = txt('pays_code');
  const pays = ref.trouverPays(v.pays_code);
  if (!pays) e.pays_code = 'Choisissez le pays d’arrivée.';
  v.fuseau = txt('fuseau') || (pays ? pays.fuseau : '');
  if (!ref.fuseauValide(v.fuseau)) e.fuseau = 'Choisissez un fuseau horaire valide.';
  v.langue = txt('langue') || (pays ? pays.langue : '');
  if (!ref.LANGUES[v.langue]) e.langue = 'Choisissez la langue de travail.';

  v.date_arrivee = txt('date_arrivee');
  const jour = jo.aujourdhui(v.fuseau && ref.fuseauValide(v.fuseau) ? v.fuseau : 'Europe/Paris', horloge.maintenant());
  if (!jo.estDateValide(v.date_arrivee)) e.date_arrivee = 'Indiquez la date d’arrivée (format jj/mm/aaaa).';
  else if (v.date_arrivee !== dateArriveeActuelle) {
    if (v.date_arrivee < jour) e.date_arrivee = `La date d’arrivée ne peut pas être dans le passé (aujourd’hui : ${ref.formaterDate(jour)}).`;
    else if (!jo.estJourOuvre(v.date_arrivee)) e.date_arrivee = 'La date d’arrivée doit être un jour ouvré (du lundi au vendredi).';
  }

  v.priorite = txt('priorite') || 'NORMALE';
  if (!['NORMALE', 'HAUTE'].includes(v.priorite)) e.priorite = 'Priorité invalide.';
  v.manager_id = txt('manager_id') ? Number(txt('manager_id')) : null;
  if (v.manager_id) {
    const m = trouverUtilisateur(db, v.manager_id);
    if (!m || !['MANAGER', 'ADMIN'].includes(m.role)) e.manager_id = 'Choisissez un manager dans la liste.';
  }
  v.commentaire = txt('commentaire');
  if (v.commentaire.length > 500) e.commentaire = 'Le commentaire ne doit pas dépasser 500 caractères.';
  return { valeurs: v, erreurs: e };
}

// ---------------------------------------------------------------------------
// Création / modification
// ---------------------------------------------------------------------------
function creerDossier(db, donnees, acteur) {
  if (!aRole(acteur, ROLES_CREATION)) throw new ErreurMetier(`La création d’une demande est réservée aux profils : ${libellesRoles(ROLES_CREATION)}.`, 403);
  const { valeurs, erreurs } = validerDonneesDossier(db, donnees);
  const kit = [].concat(donnees.kit || []).map(String);
  if (kit.length === 0) erreurs.kit = 'Sélectionnez au moins un équipement (il pourra être ajusté par l’IT).';
  if (kit.some((t) => !ref.TYPES_MATERIEL[t])) erreurs.kit = 'Type de matériel inconnu.';
  if (Object.keys(erreurs).length) throw new ErreurValidation(erreurs, { ...donnees, kit });

  return transaction(db, () => {
    const maintenant = horloge.maintenantIso();
    const reference = depot.prochaineReference(db, 'dossiers', 'ONB');
    const r = db.prepare(`INSERT INTO dossiers (reference, prenom, nom, email_perso, poste, departement, site, pays_code, fuseau, langue,
        date_arrivee, priorite, commentaire, demandeur_id, manager_id, statut, sous_etape, statut_depuis, cree_le, maj_le)
      VALUES (:reference, :prenom, :nom, :email_perso, :poste, :departement, :site, :pays_code, :fuseau, :langue,
        :date_arrivee, :priorite, :commentaire, :demandeur_id, :manager_id, 'DEMANDE_CREEE', 'SOUMISE', :maintenant, :maintenant, :maintenant)`)
      .run({ ...valeurs, email_perso: valeurs.email_perso || null, commentaire: valeurs.commentaire || null, reference, demandeur_id: acteur.id, maintenant });
    const id = Number(r.lastInsertRowid);
    materiel.insererLignes(db, id, kit.map((t) => ({
      type: t, libelle: ref.TYPES_MATERIEL[t].libelle, quantite: 1, cout_estime: ref.TYPES_MATERIEL[t].cout, commentaire: null,
    })));
    journaliser(db, {
      dossierId: id, acteurId: acteur.id, type: 'CREATION', statutApres: 'DEMANDE_CREEE', sousEtape: 'SOUMISE',
      message: `Demande de création de compte pour ${valeurs.prenom} ${valeurs.nom} (${valeurs.poste}), arrivée le ${ref.formaterDate(valeurs.date_arrivee)}`,
      details: { kit },
    });
    return { id, reference };
  });
}

/** La fiche est-elle modifiable ? → { autorise, raison } */
function evaluerModification(dossier, acteur) {
  const etapeOk = dossier.statut === 'DEMANDE_CREEE' || (dossier.statut === 'EN_PAUSE' && dossier.sous_etape === 'ATTENTE_INFO_RH');
  if (!etapeOk) return { autorise: false, raison: 'Modifiable uniquement à l’étape « Demande créée » ou en pause « attente d’informations RH ».' };
  if (!aRole(acteur, ROLES_CREATION)) return { autorise: false, raison: `Réservé aux profils : ${libellesRoles(ROLES_CREATION)}.` };
  return { autorise: true, raison: '' };
}

const CHAMPS_MODIFIABLES = ['prenom', 'nom', 'email_perso', 'poste', 'departement', 'site', 'pays_code', 'fuseau', 'langue', 'date_arrivee', 'priorite', 'manager_id', 'commentaire'];

function modifierDossier(db, id, donnees, acteur) {
  return transaction(db, () => {
    const dossier = depot.lireDossierBrut(db, id);
    const droit = evaluerModification(dossier, acteur);
    if (!droit.autorise) throw new ErreurMetier(droit.raison, 403);
    const { valeurs, erreurs } = validerDonneesDossier(db, donnees, { dateArriveeActuelle: dossier.date_arrivee });
    if (Object.keys(erreurs).length) throw new ErreurValidation(erreurs, donnees);
    const norm = (x) => (x === '' || x === undefined ? null : x);
    const changements = CHAMPS_MODIFIABLES.filter((k) => String(norm(valeurs[k]) ?? '') !== String(norm(dossier[k]) ?? ''))
      .map((k) => ({ champ: k, avant: dossier[k], apres: norm(valeurs[k]) }));
    if (changements.length === 0) return 'Aucune modification détectée.';
    const params = Object.fromEntries(CHAMPS_MODIFIABLES.map((k) => [k, norm(valeurs[k])]));
    db.prepare(`UPDATE dossiers SET ${CHAMPS_MODIFIABLES.map((k) => `${k} = :${k}`).join(', ')}, maj_le = :maj WHERE id = :id`)
      .run({ ...params, maj: horloge.maintenantIso(), id: dossier.id });
    journaliser(db, {
      dossierId: dossier.id, acteurId: acteur.id, type: 'MODIFICATION',
      message: `Fiche modifiée : ${changements.map((c) => c.champ.replace('_', ' ')).join(', ')}`,
      details: { changements },
    });
    return `Fiche mise à jour (${changements.length} champ(s) modifié(s)).`;
  });
}

// ---------------------------------------------------------------------------
// Délais (jours ouvrés)
// ---------------------------------------------------------------------------
function calculerDelais(dossier, maintenant = horloge.maintenant()) {
  const jour = jo.aujourdhui(dossier.fuseau, maintenant);
  const jourCreation = jo.aujourdhui(dossier.fuseau, new Date(dossier.cree_le));
  const jourStatut = jo.aujourdhui(dossier.fuseau, new Date(dossier.statut_depuis));
  const sla = STATUTS[dossier.statut].sla;
  const joursDansStatut = jo.joursOuvresEntre(jourStatut, jour);
  const joursAvantArrivee = jo.joursOuvresEntre(jour, dossier.date_arrivee);
  const res = {
    jour,
    joursDepuisCreation: jo.joursOuvresEntre(jourCreation, jour),
    joursDansStatut,
    sla,
    echeanceStatut: sla != null ? jo.ajouterJoursOuvres(jourStatut, sla) : null,
    joursAvantArrivee,
    depassement: sla != null ? Math.max(0, joursDansStatut - sla) : 0,
  };
  const avantCompte = ['DEMANDE_CREEE', 'VERIF_MATERIEL', 'EN_PAUSE'].includes(dossier.statut);
  if (dossier.statut === 'CLOTURE') {
    res.indicateur = { code: 'TERMINE', libelle: 'Dossier clôturé', icone: '📁', ton: 'neutral' };
  } else if (res.depassement > 0) {
    res.indicateur = { code: 'RETARD', libelle: `En retard de ${res.depassement} j. ouvré(s)`, icone: '⚠️', ton: 'danger' };
  } else if (avantCompte && joursAvantArrivee <= 2) {
    res.indicateur = {
      code: 'RISQUE',
      libelle: joursAvantArrivee < 0 ? 'Arrivée passée sans compte' : `Arrivée ${ref.libelleEcart(joursAvantArrivee)}, compte non créé`,
      icone: '⏰', ton: 'warning',
    };
  } else {
    res.indicateur = { code: 'OK', libelle: 'Dans les délais', icone: '✔️', ton: 'success' };
  }
  return res;
}

// ---------------------------------------------------------------------------
// Actions disponibles (avec raison explicite quand elles sont bloquées)
// ---------------------------------------------------------------------------
function evaluerAction(dossier, code, acteur, contexte) {
  const t = TRANSITIONS[code];
  const base = { code, libelle: t.libelle, icone: t.icone, champs: t.champs || [], destructive: !!t.destructive, autorise: false, raison: '' };
  if (dossier.statut === 'CLOTURE') return { ...base, raison: 'Le dossier est clôturé : il est en lecture seule.' };
  if (!t.de.includes(dossier.statut)) {
    return { ...base, raison: `Possible uniquement à l’étape : ${t.de.map((s) => STATUTS[s].libelle).join(' ou ')}.` };
  }
  if (!aRole(acteur, t.roles)) {
    return { ...base, raison: `Réservé aux profils : ${libellesRoles(t.roles)}. Votre profil : ${acteur ? acteur.roleLibelle : 'aucun'}.` };
  }
  const { lignes, investissements: invs, delais } = contexte;
  const enAttente = invs.filter((i) => STATUTS_INVESTISSEMENT[i.statut].enAttente);
  switch (code) {
    case 'CREER_COMPTE': {
      const r = materiel.resumeMateriel(lignes);
      if (r.total === 0) return { ...base, raison: 'Ajoutez au moins un équipement avant de créer le compte.' };
      if (r.bloquantes.length) {
        return { ...base, raison: `${r.bloquantes.length} équipement(s) non résolu(s) : ${r.bloquantes.map((l) => l.libelle).join(', ')}. Passez-les à « Disponible », « Réservé », « Commandé » ou « Livré », ou demandez un investissement.` };
      }
      break;
    }
    case 'ENVOYER_ACCES':
      if (dossier.sous_etape !== 'IDENTIFIANTS_GENERES') return { ...base, raison: 'Les accès ont déjà été transmis.' };
      break;
    case 'ACTIVER':
      if (dossier.sous_etape !== 'ACCES_ENVOYES') return { ...base, raison: 'Confirmez d’abord l’envoi des accès au collaborateur.' };
      if (dossier.date_arrivee > delais.jour) {
        return { ...base, raison: `Activation possible à partir de la date d’arrivée (${ref.formaterDate(dossier.date_arrivee)}), soit dans ${delais.joursAvantArrivee} j. ouvré(s).` };
      }
      break;
    case 'REPRENDRE':
      if (dossier.sous_etape === 'ATTENTE_INVESTISSEMENT' && enAttente.length) {
        return { ...base, raison: `${enAttente.length} demande(s) d’investissement en attente de décision : ${enAttente.map((i) => i.reference).join(', ')}.` };
      }
      break;
    default:
  }
  return { ...base, autorise: true };
}

function actionsDisponibles(dossier, acteur, contexte) {
  if (dossier.statut === 'CLOTURE') return [];
  return Object.keys(TRANSITIONS)
    .filter((code) => TRANSITIONS[code].de.includes(dossier.statut))
    .map((code) => evaluerAction(dossier, code, acteur, contexte));
}

/** Proposition d'identifiant : prenom.nom sans accents, unique. */
function proposerIdentifiant(db, prenom, nom, idDossier = 0) {
  const nettoyer = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const base = `${nettoyer(prenom)}.${nettoyer(nom)}`.slice(0, 36) || 'utilisateur';
  let candidat = base;
  for (let i = 2; db.prepare('SELECT 1 FROM dossiers WHERE compte_identifiant = ? AND id <> ?').get(candidat, idDossier); i += 1) candidat = `${base}${i}`;
  return candidat;
}

// ---------------------------------------------------------------------------
// Exécution d'une transition
// ---------------------------------------------------------------------------
function executerTransition(db, id, code, donnees, acteur) {
  if (!TRANSITIONS[code]) throw new ErreurMetier('Action inconnue.', 400);
  return transaction(db, () => {
    const dossier = depot.lireDossierBrut(db, id);
    const contexte = {
      lignes: depot.lireLignes(db, dossier.id),
      investissements: depot.lireInvestissements(db, dossier.id),
      delais: calculerDelais(dossier),
    };
    const ev = evaluerAction(dossier, code, acteur, contexte);
    if (!ev.autorise) throw new ErreurMetier(ev.raison, 409);
    const t = TRANSITIONS[code];
    const maintenant = horloge.maintenantIso();
    const motif = String(donnees.motif || '').trim();
    let statut = t.vers;
    let sousEtape = t.sousEtape;
    const extra = {};
    let message;

    switch (code) {
      case 'DEMARRER_VERIF':
        if (acteur.role === 'IT') extra.responsable_it_id = acteur.id;
        sousEtape = materiel.resumeMateriel(contexte.lignes).pret ? 'MATERIEL_OK' : 'EN_COURS';
        message = `Prise en charge par ${acteur.nom} : vérification du matériel démarrée.`;
        break;
      case 'METTRE_EN_PAUSE': {
        const erreurs = {};
        if (!PAUSES_MANUELLES.includes(donnees.sous_etape)) erreurs.sous_etape = 'Choisissez le motif de pause.';
        if (motif.length < 10) erreurs.motif = 'Décrivez précisément ce qui est attendu (10 caractères minimum).';
        if (Object.keys(erreurs).length) throw new ErreurValidation(erreurs, donnees);
        sousEtape = donnees.sous_etape;
        Object.assign(extra, { statut_avant_pause: dossier.statut, motif_pause: motif.slice(0, 500) });
        message = `Mise en pause (${libelleSousEtape('EN_PAUSE', sousEtape)}) : ${motif}`;
        break;
      }
      case 'REPRENDRE':
        statut = dossier.statut_avant_pause || 'VERIF_MATERIEL';
        sousEtape = statut === 'DEMANDE_CREEE' ? 'SOUMISE'
          : materiel.resumeMateriel(contexte.lignes).pret ? 'MATERIEL_OK' : 'EN_COURS';
        Object.assign(extra, { statut_avant_pause: null, motif_pause: null });
        message = `Reprise du dossier (fin de pause « ${libelleSousEtape('EN_PAUSE', dossier.sous_etape)} »).`;
        break;
      case 'CREER_COMPTE': {
        const identifiant = String(donnees.identifiant || '').trim().toLowerCase();
        const email = String(donnees.email || '').trim().toLowerCase();
        const erreurs = {};
        if (!RE_IDENTIFIANT.test(identifiant)) erreurs.identifiant = 'Identifiant : 3 à 40 caractères, minuscules, chiffres, point ou tiret, commençant par une lettre.';
        else if (db.prepare('SELECT 1 FROM dossiers WHERE compte_identifiant = ? AND id <> ?').get(identifiant, dossier.id)) erreurs.identifiant = 'Cet identifiant est déjà utilisé.';
        if (!RE_EMAIL.test(email) || !email.endsWith(`@${DOMAINE_EMAIL}`)) erreurs.email = `L’adresse doit appartenir au domaine @${DOMAINE_EMAIL}.`;
        else if (db.prepare('SELECT 1 FROM dossiers WHERE compte_email = ? AND id <> ?').get(email, dossier.id)) erreurs.email = 'Cette adresse est déjà attribuée.';
        if (Object.keys(erreurs).length) throw new ErreurValidation(erreurs, donnees);
        Object.assign(extra, { compte_identifiant: identifiant, compte_email: email, compte_cree_le: maintenant });
        message = `Compte créé : identifiant « ${identifiant} », adresse ${email}.`;
        break;
      }
      case 'ENVOYER_ACCES':
        message = `Accès transmis au collaborateur (langue : ${ref.libelleLangue(dossier.langue)}).`;
        break;
      case 'ACTIVER':
        extra.active_le = maintenant;
        message = 'Arrivée confirmée : compte activé.';
        break;
      case 'CLOTURER':
        extra.cloture_le = maintenant;
        message = 'Dossier clôturé : parcours d’arrivée terminé.';
        break;
      case 'ANNULER': {
        if (motif.length < 10) throw new ErreurValidation({ motif: 'Indiquez le motif d’annulation (10 caractères minimum).' }, donnees);
        Object.assign(extra, { cloture_le: maintenant, motif_cloture: motif.slice(0, 500) });
        const n = investissements.annulerDemandesEnAttente(db, dossier.id);
        message = `Demande annulée : ${motif}${n ? ` (${n} demande(s) d’investissement annulée(s))` : ''}`;
        break;
      }
      default:
    }
    depot.changerStatut(db, dossier, { statut, sousEtape, extra, acteur, message });
    return `${t.libelle} : effectué. Nouveau statut « ${STATUTS[statut].libelle} – ${libelleSousEtape(statut, sousEtape)} ».`;
  });
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------
function enrichirDossier(d, maintenant) {
  return {
    ...d,
    statutInfo: STATUTS[d.statut],
    sousEtapeLibelle: libelleSousEtape(d.statut, d.sous_etape),
    localisation: ref.localisation(d.pays_code, d.fuseau, d.langue, maintenant),
    delais: calculerDelais(d, maintenant),
  };
}

/** Liste filtrée pour le tableau de bord. */
function listerDossiers(db, filtres = {}, maintenant = horloge.maintenant()) {
  const q = String(filtres.q || '').trim().toLowerCase();
  const normaliser = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return depot.lireTousDossiersBruts(db)
    .map((d) => enrichirDossier(d, maintenant))
    .filter((d) => !filtres.statut || d.statut === filtres.statut)
    .filter((d) => !filtres.pays || d.pays_code === filtres.pays)
    .filter((d) => !filtres.alerte || ['RETARD', 'RISQUE'].includes(d.delais.indicateur.code))
    .filter((d) => !q || normaliser([d.reference, d.prenom, d.nom, d.poste, d.site, d.departement, d.pays_nom].join(' ')).includes(normaliser(q)))
    .sort((a, b) => (a.statut === 'CLOTURE') - (b.statut === 'CLOTURE') || a.date_arrivee.localeCompare(b.date_arrivee) || a.id - b.id);
}

function compterParStatut(db) {
  const res = Object.fromEntries(Object.keys(STATUTS).map((s) => [s, 0]));
  db.prepare('SELECT statut, COUNT(*) AS n FROM dossiers GROUP BY statut').all().forEach((r) => { res[r.statut] = r.n; });
  return res;
}

/** Dossier complet + tout ce dont l'écran de détail a besoin. */
function lireDossierComplet(db, id, acteur, maintenant = horloge.maintenant()) {
  const d = enrichirDossier(depot.lireDossierBrut(db, id), maintenant);
  const lignes = depot.lireLignes(db, d.id);
  const invs = depot.lireInvestissements(db, d.id);
  const rel = depot.lireRelances(db, d.id);
  const contexte = { lignes, investissements: invs, delais: d.delais };
  return {
    dossier: d,
    lignes: lignes.map((l) => ({ ...l, verrou: materiel.evaluerLigne(l) })),
    resumeMateriel: materiel.resumeMateriel(lignes),
    investissements: invs,
    relances: rel,
    historique: lireHistorique(db, d.id),
    parcours: PARCOURS,
    actions: actionsDisponibles(d, acteur, contexte),
    droits: {
      modifier: evaluerModification(d, acteur),
      materiel: materiel.evaluerGestionMateriel(d, acteur),
      investissement: investissements.evaluerDemande(d, lignes, acteur),
      decisionInvestissement: aRole(acteur, investissements.ROLES_DECISION)
        ? { autorise: true, raison: '' }
        : { autorise: false, raison: `Décision réservée aux profils : ${libellesRoles(investissements.ROLES_DECISION)}.` },
      relance: relances.evaluerRelance(d, rel, acteur, maintenant),
    },
    relanceSuggeree: relances.destinataireSuggere(d),
    identifiantPropose: d.compte_identifiant || proposerIdentifiant(db, d.prenom, d.nom, d.id),
  };
}

module.exports = {
  ROLES_CREATION, DOMAINE_EMAIL, validerDonneesDossier, creerDossier, evaluerModification, modifierDossier,
  calculerDelais, evaluerAction, actionsDisponibles, executerTransition, proposerIdentifiant,
  listerDossiers, compterParStatut, lireDossierComplet,
};
