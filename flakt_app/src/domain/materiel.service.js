'use strict';
/** Vérification du matériel : lignes d'équipement d'un dossier. */
const horloge = require('./horloge');
const depot = require('./depot');
const { transaction } = require('../db/database');
const { journaliser } = require('./historique');
const { STATUTS_LIGNE, STATUTS_INVESTISSEMENT } = require('./statuts');
const { TYPES_MATERIEL } = require('./referentiels');
const { ErreurMetier, ErreurValidation, ErreurIntrouvable } = require('./erreurs');
const { aRole, libellesRoles } = require('../profil/utilisateurs');

const STATUTS_EDITABLES = ['DEMANDE_CREEE', 'VERIF_MATERIEL', 'EN_PAUSE'];

/** Synthèse de l'état du matériel. */
function resumeMateriel(lignes) {
  const bloquantes = lignes.filter((l) => STATUTS_LIGNE[l.statut].bloquant);
  const aCommander = lignes.filter((l) => l.statut === 'A_COMMANDER' && !l.investissement_id);
  return {
    total: lignes.length,
    bloquantes,
    aCommander,
    pret: lignes.length > 0 && bloquantes.length === 0,
    coutACommander: aCommander.reduce((s, l) => s + (l.cout_estime || 0) * l.quantite, 0),
  };
}

/** Peut-on ajouter / modifier des lignes ? → { autorise, raison } */
function evaluerGestionMateriel(dossier, acteur) {
  if (!STATUTS_EDITABLES.includes(dossier.statut)) {
    return { autorise: false, raison: 'Le matériel est figé : le compte a déjà été créé ou le dossier est clôturé.' };
  }
  if (aRole(acteur, ['IT', 'ADMIN'])) return { autorise: true, raison: '' };
  if (acteur && acteur.role === 'RH' && dossier.statut === 'DEMANDE_CREEE') return { autorise: true, raison: '' };
  return {
    autorise: false,
    raison: dossier.statut === 'DEMANDE_CREEE'
      ? `Réservé aux profils : ${libellesRoles(['RH', 'IT', 'ADMIN'])}.`
      : `Une fois la vérification démarrée, seul le profil « ${libellesRoles(['IT'])} » ou « ${libellesRoles(['ADMIN'])} » modifie le matériel.`,
  };
}

/** Une ligne précise est-elle modifiable ? (verrouillée si investissement en attente) */
function evaluerLigne(ligne) {
  if (ligne.investissement_id && STATUTS_INVESTISSEMENT[ligne.investissement_statut]?.enAttente) {
    return { autorise: false, raison: `Ligne rattachée à la demande ${ligne.investissement_reference}, en attente de décision.` };
  }
  return { autorise: true, raison: '' };
}

function validerLigne(donnees) {
  const erreurs = {};
  const type = String(donnees.type || '');
  if (!TYPES_MATERIEL[type]) erreurs.type = 'Choisissez un type de matériel dans la liste.';
  const libelle = String(donnees.libelle || '').trim() || (TYPES_MATERIEL[type]?.libelle ?? '');
  if (libelle.length > 80) erreurs.libelle = 'Le libellé ne doit pas dépasser 80 caractères.';
  const quantite = Number(donnees.quantite || 1);
  if (!Number.isInteger(quantite) || quantite < 1 || quantite > 50) erreurs.quantite = 'La quantité doit être un nombre entier entre 1 et 50.';
  let cout = donnees.cout_estime === undefined || donnees.cout_estime === '' ? TYPES_MATERIEL[type]?.cout ?? null : Number(String(donnees.cout_estime).replace(',', '.'));
  if (cout !== null && (!Number.isFinite(cout) || cout < 0 || cout > 100000)) erreurs.cout_estime = 'Le coût estimé doit être un montant entre 0 et 100 000 €.';
  const commentaire = String(donnees.commentaire || '').trim();
  if (commentaire.length > 300) erreurs.commentaire = 'Le commentaire ne doit pas dépasser 300 caractères.';
  if (Object.keys(erreurs).length) throw new ErreurValidation(erreurs, donnees);
  return { type, libelle, quantite, cout_estime: cout, commentaire: commentaire || null };
}

/** Insère des lignes sans contrôle de droits (utilisé à la création du dossier). */
function insererLignes(db, dossierId, lignes) {
  const ins = db.prepare(`INSERT INTO lignes_materiel (dossier_id, type, libelle, quantite, cout_estime, commentaire, maj_le)
    VALUES (:dossierId, :type, :libelle, :quantite, :cout_estime, :commentaire, :maj)`);
  for (const l of lignes) ins.run({ dossierId, maj: horloge.maintenantIso(), ...l });
}

function ajouterLigne(db, dossierId, donnees, acteur) {
  return transaction(db, () => {
    const dossier = depot.lireDossierBrut(db, dossierId);
    const droit = evaluerGestionMateriel(dossier, acteur);
    if (!droit.autorise) throw new ErreurMetier(droit.raison, 403);
    const ligne = validerLigne(donnees);
    insererLignes(db, dossier.id, [ligne]);
    journaliser(db, { dossierId: dossier.id, acteurId: acteur.id, type: 'MATERIEL', message: `Équipement ajouté : ${ligne.libelle} × ${ligne.quantite}` });
    recalculerSousEtape(db, dossier.id, acteur);
    depot.toucher(db, dossier.id);
    return `Équipement « ${ligne.libelle} » ajouté.`;
  });
}

function lireLigne(db, dossierId, ligneId) {
  const ligne = depot.lireLignes(db, dossierId).find((l) => l.id === Number(ligneId));
  if (!ligne) throw new ErreurIntrouvable("Cette ligne de matériel n'existe pas dans ce dossier.");
  return ligne;
}

function majStatutLigne(db, dossierId, ligneId, { statut, commentaire }, acteur) {
  return transaction(db, () => {
    const dossier = depot.lireDossierBrut(db, dossierId);
    const droit = evaluerGestionMateriel(dossier, acteur);
    if (!droit.autorise) throw new ErreurMetier(droit.raison, 403);
    const ligne = lireLigne(db, dossier.id, ligneId);
    const verrou = evaluerLigne(ligne);
    if (!verrou.autorise) throw new ErreurMetier(verrou.raison, 409);
    if (!STATUTS_LIGNE[statut]) throw new ErreurValidation({ statut: 'Choisissez un statut de la liste.' }, { statut });
    const com = String(commentaire ?? ligne.commentaire ?? '').trim().slice(0, 300) || null;
    if (statut === ligne.statut && com === ligne.commentaire) return 'Aucun changement à enregistrer.';
    db.prepare('UPDATE lignes_materiel SET statut = ?, commentaire = ?, maj_le = ? WHERE id = ?')
      .run(statut, com, horloge.maintenantIso(), ligne.id);
    journaliser(db, {
      dossierId: dossier.id, acteurId: acteur.id, type: 'MATERIEL',
      message: `${ligne.libelle} : ${STATUTS_LIGNE[ligne.statut].libelle} → ${STATUTS_LIGNE[statut].libelle}`,
      details: { ligneId: ligne.id, avant: ligne.statut, apres: statut, commentaire: com },
    });
    recalculerSousEtape(db, dossier.id, acteur);
    depot.toucher(db, dossier.id);
    return `${ligne.libelle} : statut mis à jour (${STATUTS_LIGNE[statut].libelle}).`;
  });
}

function supprimerLigne(db, dossierId, ligneId, acteur) {
  return transaction(db, () => {
    const dossier = depot.lireDossierBrut(db, dossierId);
    const droit = evaluerGestionMateriel(dossier, acteur);
    if (!droit.autorise) throw new ErreurMetier(droit.raison, 403);
    const ligne = lireLigne(db, dossier.id, ligneId);
    if (ligne.investissement_id) throw new ErreurMetier(`Impossible de supprimer : la ligne est rattachée à la demande ${ligne.investissement_reference} (traçabilité).`, 409);
    db.prepare('DELETE FROM lignes_materiel WHERE id = ?').run(ligne.id);
    journaliser(db, { dossierId: dossier.id, acteurId: acteur.id, type: 'MATERIEL', message: `Équipement retiré : ${ligne.libelle}` });
    recalculerSousEtape(db, dossier.id, acteur);
    depot.toucher(db, dossier.id);
    return `Équipement « ${ligne.libelle} » retiré.`;
  });
}

/** En vérification : sous-étape EN_COURS ↔ MATERIEL_OK selon l'état des lignes. */
function recalculerSousEtape(db, dossierId, acteur) {
  const dossier = depot.lireDossierBrut(db, dossierId);
  if (dossier.statut !== 'VERIF_MATERIEL') return;
  const cible = resumeMateriel(depot.lireLignes(db, dossierId)).pret ? 'MATERIEL_OK' : 'EN_COURS';
  if (cible !== dossier.sous_etape) {
    depot.changerStatut(db, dossier, {
      statut: 'VERIF_MATERIEL', sousEtape: cible, acteur,
      message: cible === 'MATERIEL_OK'
        ? 'Tout le matériel est résolu : le compte peut être créé.'
        : 'Au moins un équipement est à nouveau non résolu.',
    });
  }
}

module.exports = {
  resumeMateriel, evaluerGestionMateriel, evaluerLigne, validerLigne, insererLignes,
  ajouterLigne, majStatutLigne, supprimerLigne, recalculerSousEtape,
};
