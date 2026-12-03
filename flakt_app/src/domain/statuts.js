'use strict';
/**
 * Cycle de vie d'un dossier d'arrivée (Tâche 1).
 *
 *   DEMANDE_CREEE ──► VERIF_MATERIEL ──► COMPTE_CREE ──► ACTIF ──► CLOTURE
 *        │   ▲              │   ▲
 *        ▼   │              ▼   │
 *        EN_PAUSE ◄─────────┘   │   (reprise vers le statut d'origine)
 *                               │
 *   (annulation possible depuis tout statut non clôturé → CLOTURE / ANNULE)
 *
 * Chaque statut porte : libellé, icône (jamais la couleur seule), ton visuel,
 * SLA en jours ouvrés et sous-étapes.
 */

const STATUTS = {
  DEMANDE_CREEE: {
    libelle: 'Demande créée', icone: '📝', ton: 'info', ordre: 1, sla: 1,
    description: 'La demande RH est enregistrée et attend sa prise en charge par le service informatique.',
    sousEtapes: { SOUMISE: 'Soumise au service IT' },
  },
  VERIF_MATERIEL: {
    libelle: 'Vérification du matériel', icone: '🔍', ton: 'progress', ordre: 2, sla: 3,
    description: "Le service informatique vérifie la disponibilité de chaque équipement.",
    sousEtapes: { EN_COURS: 'Vérification en cours', MATERIEL_OK: 'Matériel prêt' },
  },
  EN_PAUSE: {
    libelle: 'En pause', icone: '⏸️', ton: 'warning', ordre: 2.5, sla: 5,
    description: 'Le dossier est suspendu dans l’attente d’un élément extérieur.',
    sousEtapes: {
      ATTENTE_INVESTISSEMENT: "En attente de validation d'investissement",
      ATTENTE_INFO_RH: "En attente d'informations RH",
      ATTENTE_LIVRAISON: 'En attente de livraison du matériel',
    },
  },
  COMPTE_CREE: {
    libelle: 'Compte créé', icone: '🔑', ton: 'accent', ordre: 3, sla: 2,
    description: 'Le compte informatique existe ; les accès doivent être transmis.',
    sousEtapes: { IDENTIFIANTS_GENERES: 'Identifiants générés', ACCES_ENVOYES: 'Accès transmis' },
  },
  ACTIF: {
    libelle: 'Actif', icone: '✅', ton: 'success', ordre: 4, sla: 5,
    description: 'Le collaborateur est arrivé et son compte est activé.',
    sousEtapes: { PREMIERE_CONNEXION: 'Compte activé (1re connexion)' },
  },
  CLOTURE: {
    libelle: 'Clôturé', icone: '📁', ton: 'neutral', ordre: 5, sla: null,
    description: 'Le dossier est terminé ou annulé ; il est en lecture seule.',
    sousEtapes: { TERMINE: 'Terminé', ANNULE: 'Annulé' },
  },
};

/** Étapes affichées dans le fil d'Ariane de progression (la pause est une déviation). */
const PARCOURS = ['DEMANDE_CREEE', 'VERIF_MATERIEL', 'COMPTE_CREE', 'ACTIF', 'CLOTURE'];

/**
 * Transitions métier. `roles` = rôles autorisés. `champs` = données à saisir.
 * Les préconditions dynamiques (matériel, investissements, dates…) sont
 * évaluées dans dossiers.service.js → evaluerAction().
 */
const TRANSITIONS = {
  DEMARRER_VERIF: {
    libelle: 'Prendre en charge et vérifier le matériel', icone: '🔍',
    de: ['DEMANDE_CREEE'], vers: 'VERIF_MATERIEL', sousEtape: 'EN_COURS', roles: ['IT', 'ADMIN'],
  },
  METTRE_EN_PAUSE: {
    libelle: 'Mettre en pause', icone: '⏸️',
    de: ['DEMANDE_CREEE', 'VERIF_MATERIEL'], vers: 'EN_PAUSE', roles: ['RH', 'IT', 'ADMIN'],
    champs: ['sous_etape', 'motif'],
  },
  REPRENDRE: {
    libelle: 'Reprendre le dossier', icone: '▶️',
    de: ['EN_PAUSE'], vers: null /* statut_avant_pause */, roles: ['RH', 'IT', 'ADMIN'],
  },
  CREER_COMPTE: {
    libelle: 'Créer le compte', icone: '🔑',
    de: ['VERIF_MATERIEL'], vers: 'COMPTE_CREE', sousEtape: 'IDENTIFIANTS_GENERES', roles: ['IT', 'ADMIN'],
    champs: ['identifiant', 'email'],
  },
  ENVOYER_ACCES: {
    libelle: 'Confirmer l’envoi des accès', icone: '📨',
    de: ['COMPTE_CREE'], vers: 'COMPTE_CREE', sousEtape: 'ACCES_ENVOYES', roles: ['IT', 'ADMIN'],
  },
  ACTIVER: {
    libelle: 'Activer le compte (arrivée confirmée)', icone: '✅',
    de: ['COMPTE_CREE'], vers: 'ACTIF', sousEtape: 'PREMIERE_CONNEXION', roles: ['IT', 'RH', 'ADMIN'],
  },
  CLOTURER: {
    libelle: 'Clôturer le dossier', icone: '📁',
    de: ['ACTIF'], vers: 'CLOTURE', sousEtape: 'TERMINE', roles: ['RH', 'ADMIN'],
  },
  ANNULER: {
    libelle: 'Annuler la demande', icone: '✖️',
    de: ['DEMANDE_CREEE', 'VERIF_MATERIEL', 'EN_PAUSE', 'COMPTE_CREE'], vers: 'CLOTURE', sousEtape: 'ANNULE',
    roles: ['RH', 'ADMIN'], champs: ['motif'], destructive: true,
  },
};

/** Sous-étapes de pause choisissables manuellement (l'investissement passe par son propre formulaire). */
const PAUSES_MANUELLES = ['ATTENTE_INFO_RH', 'ATTENTE_LIVRAISON'];

const STATUTS_LIGNE = {
  A_VERIFIER: { libelle: 'À vérifier', icone: '❔', ton: 'info', bloquant: true },
  DISPONIBLE: { libelle: 'Disponible en stock', icone: '✔️', ton: 'success', bloquant: false },
  RESERVE: { libelle: 'Réservé', icone: '📌', ton: 'success', bloquant: false },
  A_COMMANDER: { libelle: 'À commander (investissement)', icone: '🛒', ton: 'warning', bloquant: true },
  COMMANDE: { libelle: 'Commandé', icone: '🚚', ton: 'progress', bloquant: false },
  LIVRE: { libelle: 'Livré', icone: '📦', ton: 'success', bloquant: false },
  INDISPONIBLE: { libelle: 'Indisponible', icone: '⛔', ton: 'danger', bloquant: true },
};

const STATUTS_INVESTISSEMENT = {
  SOUMISE: { libelle: 'Soumise', icone: '📤', ton: 'info', enAttente: true },
  EN_VALIDATION: { libelle: 'En validation', icone: '⏳', ton: 'warning', enAttente: true },
  APPROUVEE: { libelle: 'Approuvée', icone: '👍', ton: 'success', enAttente: false },
  REFUSEE: { libelle: 'Refusée', icone: '👎', ton: 'danger', enAttente: false },
  ANNULEE: { libelle: 'Annulée', icone: '✖️', ton: 'neutral', enAttente: false },
};

function libelleSousEtape(statut, sousEtape) {
  return (STATUTS[statut] && STATUTS[statut].sousEtapes[sousEtape]) || sousEtape || '';
}

module.exports = {
  STATUTS, PARCOURS, TRANSITIONS, PAUSES_MANUELLES, STATUTS_LIGNE, STATUTS_INVESTISSEMENT, libelleSousEtape,
};
