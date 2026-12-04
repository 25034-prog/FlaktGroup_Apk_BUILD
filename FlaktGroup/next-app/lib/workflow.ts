// LA machine à états : source unique de vérité pour l'interface.
// Un bouton d'action n'existe que si une transition ci-dessous l'autorise
// pour le rôle courant. L'API PHP doit appliquer les mêmes règles.
import type { IconeNom } from './icones';
import { STATUTS } from './referentiel';
import type { Role, Statut } from './types';

export type ChampRequis = 'commentaire' | 'dateDepart' | 'materielRestitue';

export interface Transition {
  de: Statut;
  vers: Statut;
  roles: Role[];
  /** Texte du bouton */
  libelle: string;
  /** Explication sous le bouton */
  description: string;
  icone: IconeNom;
  champs: ChampRequis[];
  /** Chemin non nominal (mise en pause) : bouton orange */
  alternative?: boolean;
}

/** Seul ce rôle peut créer une demande (statut initial DEMANDE_CREEE). */
export const CREATEUR: Role = 'RH';

export const TRANSITIONS: Transition[] = [
  // ---------- PHASE ARRIVÉE ----------
  {
    de: 'DEMANDE_CREEE', vers: 'VERIFICATION_IT', roles: ['IT'],
    libelle: 'Prendre en charge',
    description: "L'IT commence la vérification du matériel.",
    icone: 'lecture', champs: [],
  },
  {
    de: 'VERIFICATION_IT', vers: 'MATERIEL_OK', roles: ['IT'],
    libelle: 'Matériel disponible',
    description: 'Tout le matériel demandé est en stock et prêt.',
    icone: 'check', champs: [],
  },
  {
    de: 'VERIFICATION_IT', vers: 'EN_PAUSE_INVESTISSEMENT', roles: ['IT'],
    libelle: 'Matériel manquant',
    description: 'Met le dossier en pause en attendant un investissement.',
    icone: 'pause', champs: ['commentaire'], alternative: true,
  },
  {
    de: 'EN_PAUSE_INVESTISSEMENT', vers: 'MATERIEL_OK', roles: ['IT', 'MANAGER'],
    libelle: 'Investissement validé',
    description: 'Le matériel a été acheté ou réceptionné : le dossier reprend.',
    icone: 'euro', champs: [],
  },
  {
    de: 'MATERIEL_OK', vers: 'COMPTE_CREE', roles: ['IT'],
    libelle: 'Créer les comptes',
    description: 'Crée les accès AD, messagerie, VPN et ERP.',
    icone: 'cle', champs: [],
  },
  {
    de: 'COMPTE_CREE', vers: 'MANAGER_INFORME', roles: ['MANAGER'], // seul le manager confirme
    libelle: 'Confirmer : manager informé',
    description: "Le manager a reçu les accès et prépare l'accueil.",
    icone: 'mail', champs: [],
  },
  // ---------- PHASE DÉPART ----------
  {
    de: 'MANAGER_INFORME', vers: 'DEPART_DECLARE', roles: ['RH', 'MANAGER'],
    libelle: 'Déclarer le départ',
    description: 'Lance la procédure de sortie du collaborateur.',
    icone: 'deconnexion', champs: ['dateDepart'],
  },
  {
    de: 'DEPART_DECLARE', vers: 'EN_SUIVI_MAIL', roles: ['IT'],
    libelle: 'Désactiver et rediriger la messagerie',
    description: 'Comptes désactivés, mails redirigés vers le manager.',
    icone: 'envoi', champs: [],
  },
  {
    de: 'EN_SUIVI_MAIL', vers: 'RAPPEL_ENVOYE', roles: ['IT'],
    libelle: 'Envoyer un rappel',
    description: 'Rappel au manager : restitution du matériel et des données.',
    icone: 'cloche', champs: [],
  },
  {
    de: 'RAPPEL_ENVOYE', vers: 'FERME', roles: ['IT'],
    libelle: 'Fermer définitivement',
    description: 'Suppression définitive des comptes. Action irréversible.',
    icone: 'cadenas', champs: ['materielRestitue'],
  },
];

/** Seuls les RH peuvent supprimer un membre (dossier + compte employé). */
export const peutSupprimer = (role: Role) => role === CREATEUR;

export const depuis = (s: Statut) => TRANSITIONS.filter((t) => t.de === s);

export const actionsPour = (s: Statut, role: Role) =>
  depuis(s).filter((t) => t.roles.includes(role));

export const estAMonTour = (s: Statut, role: Role) => actionsPour(s, role).length > 0;

export const transitionValide = (de: Statut, vers: Statut, role: Role) =>
  TRANSITIONS.some((t) => t.de === de && t.vers === vers && t.roles.includes(role));

/** Rôles qui peuvent faire avancer un dossier à ce statut. */
export const responsables = (s: Statut): Role[] =>
  Array.from(new Set(depuis(s).flatMap((t) => t.roles)));

/** Avancement entre 0 et 1 (barres de progression). */
export const progression = (s: Statut) => STATUTS[s].ordre / STATUTS.FERME.ordre;
