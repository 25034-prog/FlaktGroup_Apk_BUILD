import type { Identifiants, IdentifiantsEmploye } from '../auth';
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
  creerMembre(demande: DemandeArrivee, role: Role): Promise<{ dossier: Dossier; identifiants: Identifiants }>;
  /** Employé : demande de départ (date souhaitée + motif), ou annulation si date = null. */
  demanderDepart(id: number, date: string | null, motif: string | null): Promise<Dossier>;
  /** RH : identifiants de l'employé (mot de passe null s'il a choisi le sien). */
  getIdentifiants(id: number, role: Role): Promise<IdentifiantsEmploye>;
  /** RH : génère un nouveau mot de passe temporaire. */
  reinitialiserMdp(id: number, role: Role): Promise<IdentifiantsEmploye>;
  /** POST ?action=etape */
  changerEtape(id: number, cible: Statut, role: Role, params?: ParametresEtape): Promise<Dossier>;
  /** POST ?action=supprimer (RH uniquement) */
  supprimerDossier(id: number, role: Role): Promise<void>;
  /** GET ?action=acces&id=... */
  getAcces(id: number): Promise<Acces[]>;
  /** POST ?action=acces */
  majAcces(id: number, type: string, etat: EtatAcces, role: Role): Promise<Acces[]>;
}
