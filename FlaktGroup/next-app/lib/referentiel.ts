// Libellés, couleurs et icônes des rôles, statuts et accès.
import type { IconeNom } from './icones';
import type { EtatAcces, Phase, Role, Statut } from './types';

export const COULEURS = {
  // Palette alignée sur les couleurs FläktGroup (bronze / taupe)
  primaire: '#8A7560',
  arrivee: '#8A7560',
  pause: '#E65100',
  depart: '#4E5D78',
  ferme: '#667085',
  valide: '#2E7D32',
  aTraiter: '#F9A825',
  futur: '#BDBDBD',
} as const;

export const ROLES: Role[] = ['RH', 'IT', 'MANAGER'];

export const ROLE_INFO: Record<Role, { libelle: string; service: string; mission: string; icone: IconeNom }> = {
  RH: {
    libelle: 'RH',
    service: 'Ressources humaines',
    mission: 'Je prépare les arrivées et je déclare les départs.',
    icone: 'mallette',
  },
  IT: {
    libelle: 'IT',
    service: 'Informatique',
    mission: "J'équipe les collaborateurs et je sécurise leurs comptes.",
    icone: 'ordinateur',
  },
  MANAGER: {
    libelle: 'Manager',
    service: 'Management',
    mission: "J'accueille et j'accompagne mon équipe.",
    icone: 'utilisateurs',
  },
};

interface InfoStatut {
  libelle: string;
  phase: Phase;
  /** Position dans le stepper (la pause partage l'ordre de VERIFICATION_IT). */
  ordre: number;
  icone: IconeNom;
}

export const STATUTS: Record<Statut, InfoStatut> = {
  DEMANDE_CREEE: { libelle: 'Demande créée', phase: 'arrivee', ordre: 0, icone: 'document' },
  VERIFICATION_IT: { libelle: 'Vérification IT', phase: 'arrivee', ordre: 1, icone: 'recherche' },
  EN_PAUSE_INVESTISSEMENT: { libelle: 'En pause (investissement)', phase: 'arrivee', ordre: 1, icone: 'pause' },
  MATERIEL_OK: { libelle: 'Matériel prêt', phase: 'arrivee', ordre: 2, icone: 'colis' },
  COMPTE_CREE: { libelle: 'Comptes créés', phase: 'arrivee', ordre: 3, icone: 'cle' },
  MANAGER_INFORME: { libelle: 'Manager informé', phase: 'arrivee', ordre: 4, icone: 'mail' },
  DEPART_DECLARE: { libelle: 'Départ déclaré', phase: 'depart', ordre: 5, icone: 'deconnexion' },
  EN_SUIVI_MAIL: { libelle: 'Suivi mail', phase: 'depart', ordre: 6, icone: 'envoi' },
  RAPPEL_ENVOYE: { libelle: 'Rappel envoyé', phase: 'depart', ordre: 7, icone: 'cloche' },
  FERME: { libelle: 'Compte fermé', phase: 'termine', ordre: 8, icone: 'cadenas' },
};

export const TOUS_STATUTS = Object.keys(STATUTS) as Statut[];

export const ETAPES_ARRIVEE: Statut[] = [
  'DEMANDE_CREEE',
  'VERIFICATION_IT',
  'MATERIEL_OK',
  'COMPTE_CREE',
  'MANAGER_INFORME',
];

export const ETAPES_DEPART: Statut[] = ['DEPART_DECLARE', 'EN_SUIVI_MAIL', 'RAPPEL_ENVOYE', 'FERME'];

export const estPause = (s: Statut) => s === 'EN_PAUSE_INVESTISSEMENT';
export const estFerme = (s: Statut) => s === 'FERME';

export function couleurStatut(s: Statut): string {
  if (estPause(s)) return COULEURS.pause;
  const phase = STATUTS[s].phase;
  if (phase === 'arrivee') return COULEURS.arrivee;
  if (phase === 'depart') return COULEURS.depart;
  return COULEURS.ferme;
}

export const ETATS_ACCES: Record<EtatAcces, { libelle: string; couleur: string }> = {
  ACTIF: { libelle: 'Actif', couleur: COULEURS.valide },
  DESACTIVE: { libelle: 'Désactivé', couleur: COULEURS.pause },
  SUPPRIME: { libelle: 'Supprimé', couleur: COULEURS.ferme },
};

export const TYPES_ACCES: Record<string, { libelle: string; icone: IconeNom }> = {
  AD: { libelle: 'Compte Windows (AD)', icone: 'utilisateur' },
  MAIL: { libelle: 'Messagerie', icone: 'mail' },
  VPN: { libelle: 'VPN', icone: 'bouclier' },
  ERP: { libelle: 'ERP', icone: 'batiment' },
};
