'use strict';
/**
 * Relances : rappel adressé à l'acteur qui bloque le dossier.
 * Règle anti-harcèlement : au plus une relance par jour ouvré et par dossier.
 * La réponse est attendue sous 2 jours ouvrés (échéance).
 */
const horloge = require('./horloge');
const depot = require('./depot');
const { transaction } = require('../db/database');
const { journaliser } = require('./historique');
const { ROLES, formaterDate } = require('./referentiels');
const { aujourdhui, ajouterJoursOuvres } = require('./joursOuvres');
const { ErreurMetier, ErreurValidation } = require('./erreurs');

const DELAI_REPONSE_JOURS_OUVRES = 2;
const CANAUX = { EMAIL: { libelle: 'E-mail', icone: '✉️' }, TEAMS: { libelle: 'Teams', icone: '💬' }, TELEPHONE: { libelle: 'Téléphone', icone: '📞' } };

/** Qui faut-il relancer selon l'étape ? */
function destinataireSuggere(dossier) {
  switch (dossier.statut) {
    case 'DEMANDE_CREEE':
    case 'VERIF_MATERIEL':
    case 'COMPTE_CREE':
      return 'IT';
    case 'EN_PAUSE':
      if (dossier.sous_etape === 'ATTENTE_INFO_RH') return 'RH';
      if (dossier.sous_etape === 'ATTENTE_INVESTISSEMENT') return 'MANAGER';
      return 'IT';
    case 'ACTIF':
      return 'RH';
    default:
      return 'IT';
  }
}

function idDestinataire(dossier, role) {
  if (role === 'IT') return dossier.responsable_it_id || null;
  if (role === 'MANAGER') return dossier.manager_id || null;
  if (role === 'RH') return dossier.demandeur_id || null;
  return null;
}

/** Peut-on relancer maintenant ? → { autorise, raison, prochaineDate } */
function evaluerRelance(dossier, relances, acteur, maintenant = horloge.maintenant()) {
  if (!acteur) return { autorise: false, raison: 'Sélectionnez un profil pour relancer.' };
  if (dossier.statut === 'CLOTURE') return { autorise: false, raison: 'Le dossier est clôturé : plus aucune relance n’est nécessaire.' };
  const jour = aujourdhui(dossier.fuseau, maintenant);
  const derniere = relances[0];
  if (derniere) {
    const jourDerniere = aujourdhui(dossier.fuseau, new Date(derniere.cree_le));
    const prochaine = ajouterJoursOuvres(jourDerniere, 1);
    if (jour < prochaine) {
      return {
        autorise: false,
        prochaineDate: prochaine,
        raison: `Une relance a déjà été envoyée le ${formaterDate(jourDerniere)}. Prochaine relance possible le ${formaterDate(prochaine)} (1 relance max. par jour ouvré).`,
      };
    }
  }
  return { autorise: true, raison: '' };
}

function creerRelance(db, dossierId, donnees, acteur) {
  return transaction(db, () => {
    const dossier = depot.lireDossierBrut(db, dossierId);
    const droit = evaluerRelance(dossier, depot.lireRelances(db, dossier.id), acteur);
    if (!droit.autorise) throw new ErreurMetier(droit.raison, 409);
    const erreurs = {};
    const role = String(donnees.destinataire_role || destinataireSuggere(dossier));
    if (!ROLES[role]) erreurs.destinataire_role = 'Choisissez un destinataire.';
    const canal = String(donnees.canal || 'EMAIL');
    if (!CANAUX[canal]) erreurs.canal = 'Choisissez un canal.';
    const message = String(donnees.message || '').trim();
    if (message.length < 5) erreurs.message = 'Écrivez un message de relance (5 caractères minimum).';
    if (message.length > 500) erreurs.message = 'Le message ne doit pas dépasser 500 caractères.';
    if (Object.keys(erreurs).length) throw new ErreurValidation(erreurs, donnees);

    const jour = aujourdhui(dossier.fuseau, horloge.maintenant());
    const echeance = ajouterJoursOuvres(jour, DELAI_REPONSE_JOURS_OUVRES);
    db.prepare(`INSERT INTO relances (dossier_id, auteur_id, destinataire_role, destinataire_id, canal, message, statut_dossier, echeance, cree_le)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(dossier.id, acteur.id, role, idDestinataire(dossier, role), canal, message, dossier.statut, echeance, horloge.maintenantIso());
    journaliser(db, {
      dossierId: dossier.id, acteurId: acteur.id, type: 'RELANCE',
      message: `Relance ${CANAUX[canal].libelle} → ${ROLES[role].libelle} : « ${message} » (réponse attendue le ${formaterDate(echeance)})`,
    });
    depot.toucher(db, dossier.id);
    return `Relance envoyée à ${ROLES[role].libelle} ; réponse attendue le ${formaterDate(echeance)}.`;
  });
}

module.exports = { CANAUX, DELAI_REPONSE_JOURS_OUVRES, destinataireSuggere, evaluerRelance, creerRelance };
