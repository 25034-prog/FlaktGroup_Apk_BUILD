// Modèle de données partagé par toute l'application.

export type Role = 'RH' | 'IT' | 'MANAGER';

export type Statut =
  | 'DEMANDE_CREEE'
  | 'VERIFICATION_IT'
  | 'EN_PAUSE_INVESTISSEMENT'
  | 'MATERIEL_OK'
  | 'COMPTE_CREE'
  | 'MANAGER_INFORME'
  | 'DEPART_DECLARE'
  | 'EN_SUIVI_MAIL'
  | 'RAPPEL_ENVOYE'
  | 'FERME';

export type Phase = 'arrivee' | 'depart' | 'termine';

export type EtatAcces = 'ACTIF' | 'DESACTIVE' | 'SUPPRIME';

/** Une ligne de l'historique (timeline). Dates au format "YYYY-MM-DD HH:mm:ss". */
export interface Evenement {
  statut: Statut;
  role: Role | null;
  auteur: string | null;
  commentaire: string | null;
  date: string | null;
}

/** Un compte informatique du collaborateur (AD, MAIL, VPN, ERP…). */
export interface Acces {
  id: number | null;
  type: string;
  etat: EtatAcces;
  identifiant: string | null;
  date: string | null;
}

export interface DemandeDepart {
  /** Date de départ souhaitée "YYYY-MM-DD" */
  date: string;
  motif: string | null;
  /** Date de la demande */
  le: string | null;
}

export interface Dossier {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  poste: string;
  service: string;
  managerNom: string;
  statut: Statut;
  /** "YYYY-MM-DD" */
  dateArrivee: string | null;
  /** "YYYY-MM-DD" */
  dateDepart: string | null;
  materiel: string[];
  commentaire: string | null;
  /** Départ demandé par l'employé (en attente de validation RH / Manager). */
  demandeDepart: DemandeDepart | null;
  historique: Evenement[];
  acces: Acces[];
  createdAt: string | null;
  updatedAt: string | null;
}

/**
 * Données saisies par les RH dans le formulaire d'arrivée.
 * Seuls nom, prénom, email et date sont demandés ; le reste est facultatif.
 */
export interface DemandeArrivee {
  nom: string;
  prenom: string;
  email: string;
  /** "YYYY-MM-DD" */
  dateArrivee: string;
  poste?: string;
  service?: string;
  managerNom?: string;
  materiel?: string[];
  commentaire?: string | null;
}

export interface ParametresEtape {
  commentaire?: string | null;
  dateDepart?: string | null;
  materielRestitue?: boolean | null;
}

export const MATERIEL_DISPONIBLE = [
  'PC portable',
  'Écran',
  'Clavier / souris',
  'Téléphone',
  'Badge',
  'Casque',
];

export const SERVICES = [
  'Production',
  'R&D',
  'Commercial',
  'Finance',
  'Logistique',
  'Informatique',
  'Ressources humaines',
];
