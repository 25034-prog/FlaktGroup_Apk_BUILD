'use strict';
/**
 * Dépôt (accès bas niveau aux tables du parcours d'arrivée).
 * Partagé par les services métier ; aucune règle métier ici hormis
 * l'écriture systématique dans l'historique lors d'un changement de statut.
 */
const horloge = require('./horloge');
const { journaliser } = require('./historique');
const { ErreurIntrouvable } = require('./erreurs');
const { STATUTS, libelleSousEtape } = require('./statuts');

const SELECT_DOSSIER = `SELECT d.*,
    dem.nom AS demandeur_nom, man.nom AS manager_nom, it.nom AS responsable_it_nom,
    p.nom AS pays_nom, p.drapeau AS pays_drapeau
  FROM dossiers d
  JOIN utilisateurs dem ON dem.id = d.demandeur_id
  LEFT JOIN utilisateurs man ON man.id = d.manager_id
  LEFT JOIN utilisateurs it  ON it.id  = d.responsable_it_id
  LEFT JOIN pays p ON p.code = d.pays_code`;

function lireDossierBrut(db, id) {
  const d = db.prepare(`${SELECT_DOSSIER} WHERE d.id = ?`).get(Number(id));
  if (!d) throw new ErreurIntrouvable(`Le dossier n°${id} n'existe pas ou a été supprimé.`);
  return { ...d };
}

function lireTousDossiersBruts(db) {
  return db.prepare(`${SELECT_DOSSIER} ORDER BY d.date_arrivee, d.id`).all().map((d) => ({ ...d }));
}

function lireLignes(db, dossierId) {
  return db.prepare(`SELECT l.*, i.reference AS investissement_reference, i.statut AS investissement_statut
      FROM lignes_materiel l LEFT JOIN demandes_investissement i ON i.id = l.investissement_id
     WHERE l.dossier_id = ? ORDER BY l.id`).all(dossierId).map((l) => ({ ...l }));
}

function lireInvestissements(db, dossierId) {
  return db.prepare(`SELECT i.*, dem.nom AS demandeur_nom, val.nom AS valideur_nom
      FROM demandes_investissement i
      JOIN utilisateurs dem ON dem.id = i.demandeur_id
      LEFT JOIN utilisateurs val ON val.id = i.valideur_id
     WHERE i.dossier_id = ? ORDER BY i.id DESC`).all(dossierId).map((i) => ({ ...i }));
}

function lireRelances(db, dossierId) {
  return db.prepare(`SELECT r.*, a.nom AS auteur_nom, dst.nom AS destinataire_nom
      FROM relances r JOIN utilisateurs a ON a.id = r.auteur_id
      LEFT JOIN utilisateurs dst ON dst.id = r.destinataire_id
     WHERE r.dossier_id = ? ORDER BY r.cree_le DESC, r.id DESC`).all(dossierId).map((r) => ({ ...r }));
}

/**
 * Change le statut / la sous-étape d'un dossier et journalise la transition.
 * `extra` : colonnes supplémentaires à mettre à jour (liste blanche).
 */
const COLONNES_EXTRA = new Set([
  'statut_avant_pause', 'motif_pause', 'motif_cloture', 'compte_identifiant', 'compte_email',
  'compte_cree_le', 'active_le', 'cloture_le', 'responsable_it_id',
]);

function changerStatut(db, dossier, { statut, sousEtape, extra = {}, acteur, message, details = null }) {
  const maintenant = horloge.maintenantIso();
  const changeStatut = statut !== dossier.statut;
  const sets = ['statut = :statut', 'sous_etape = :sousEtape', 'maj_le = :maintenant'];
  const params = { statut, sousEtape, maintenant, id: dossier.id };
  if (changeStatut) sets.push('statut_depuis = :maintenant');
  for (const [col, val] of Object.entries(extra)) {
    if (!COLONNES_EXTRA.has(col)) throw new Error(`Colonne non autorisée : ${col}`);
    sets.push(`${col} = :${col}`);
    params[col] = val;
  }
  db.prepare(`UPDATE dossiers SET ${sets.join(', ')} WHERE id = :id`).run(params);
  journaliser(db, {
    dossierId: dossier.id,
    acteurId: acteur ? acteur.id : null,
    type: 'TRANSITION',
    statutAvant: dossier.statut,
    statutApres: statut,
    sousEtape,
    message: message || `${STATUTS[dossier.statut].libelle} → ${STATUTS[statut].libelle} (${libelleSousEtape(statut, sousEtape)})`,
    details,
  });
}

function toucher(db, dossierId) {
  db.prepare('UPDATE dossiers SET maj_le = ? WHERE id = ?').run(horloge.maintenantIso(), dossierId);
}

/** Génère la prochaine référence séquentielle de l'année (ex. ONB-2026-0007). */
function prochaineReference(db, table, prefixe) {
  const annee = horloge.maintenant().getUTCFullYear();
  const base = `${prefixe}-${annee}-`;
  const row = db.prepare(`SELECT reference FROM ${table} WHERE reference LIKE ? ORDER BY reference DESC LIMIT 1`).get(`${base}%`);
  const n = row ? Number(row.reference.slice(base.length)) + 1 : 1;
  return `${base}${String(n).padStart(4, '0')}`;
}

module.exports = {
  lireDossierBrut, lireTousDossiersBruts, lireLignes, lireInvestissements, lireRelances,
  changerStatut, toucher, prochaineReference,
};
