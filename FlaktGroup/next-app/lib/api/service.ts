import type { Identifiants, IdentifiantsEmploye } from '../auth';

/** Résultat de la création d'un membre. emailEnvoi = undefined en mode démo (pas de serveur). */
export interface MembreCree {
  dossier: Dossier;
  identifiants: Identifiants;
  emailEnvoi?: { envoye: boolean; erreur: string | null };
}
import type { Acces, DemandeArrivee, Dossier, EtatAcces, ParametresEtape, Role, Statut } from '../types';

/**
 * Contrat de la couche d'accès aux données. Deux implémentations :
 * HttpApi (API PHP réelle) et MockApi (démo dans le navigateur).
 */
export interface ApiService {
  /** GET ?action=dossiers[&statut=...&q=...] */
  getDossiers(filtres?: { statut?: string; recherche?: string }): Promise<Dossier[]>;
  /** GET ?action=dossiers&id=... */
  getDossier(id: number): Promise<Dossier>;
  /** POST ?action=creer */
  creerDossier(demande: DemandeArrivee, role: Role): Promise<Dossier>;
  /** Crée le dossier + le compte employé, renvoie les identifiants temporaires. */
  creerMembre(demande: DemandeArrivee, role: Role): Promise<MembreCree>;
  /** Employé : demande de départ (date souhaitée + motif), ou annulation si date = null. */
  demanderDepart(id: number, date: string | null, motif: string | null): Promise<Dossier>;
  /** RH : identifiants de l'employé avec le mot de passe généré à la création. */
  getIdentifiants(id: number, role: Role): Promise<IdentifiantsEmploye>;
  /** POST ?action=etape */
  changerEtape(id: number, cible: Statut, role: Role, params?: ParametresEtape): Promise<Dossier>;
  /** POST ?action=supprimer (RH uniquement) */
  supprimerDossier(id: number, role: Role): Promise<void>;
  /** GET ?action=acces&id=... */
  getAcces(id: number): Promise<Acces[]>;
  /** POST ?action=acces */
  majAcces(id: number, type: string, etat: EtatAcces, role: Role): Promise<Acces[]>;
}
