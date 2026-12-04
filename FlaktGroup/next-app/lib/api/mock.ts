// Implémentation de démo, sans serveur : les dossiers vivent dans le navigateur
// (localStorage) et suivent les mêmes règles que l'API (machine à états, historique).
// Sert à développer sans attendre le back, et de plan B pendant la démo.
import {
  creerCompteEmploye,
  emailDisponible,
  identifiantsEmploye,
  reinitialiserMdpEmploye,
  supprimerCompteEmploye,
  type Identifiants,
  type IdentifiantsEmploye,
} from '../auth';
import { config } from '../config';
import { maintenantSQL } from '../dates';
import { correspond, normaliserDossier } from '../normalisation';
import { transitionValide, CREATEUR } from '../workflow';
import type { Acces, DemandeArrivee, Dossier, EtatAcces, ParametresEtape, Role, Statut } from '../types';
import seed from '../mock-data.json';
import { ApiError } from './erreurs';
import type { ApiService } from './service';

const CLE = 'flakt_dossiers_v2';
const attendre = (ms = 350) => new Promise((r) => setTimeout(r, ms));

export class MockApi implements ApiService {
  private dossiers: Dossier[] | null = null;

  private liste(): Dossier[] {
    if (this.dossiers) return this.dossiers;
    if (typeof window !== 'undefined') {
      try {
        const s = window.localStorage.getItem(CLE);
        if (s) {
          const parsed = JSON.parse(s) as { dossiers?: Dossier[] };
          if (Array.isArray(parsed.dossiers)) this.dossiers = parsed.dossiers;
        }
      } catch {
        /* stockage indisponible : on repart des données de démo */
      }
    }
    if (!this.dossiers) {
      // Premier lancement : application vide (ou dossiers fictifs si config.donneesDemo).
      const brut = config.donneesDemo ? (seed as unknown as { data: Record<string, unknown>[] }).data : [];
      this.dossiers = brut.map(normaliserDossier);
    }
    return this.dossiers;
  }

  private sauver() {
    try {
      window.localStorage.setItem(CLE, JSON.stringify({ dossiers: this.dossiers }));
    } catch {
      /* pas grave en démo */
    }
  }

  /** Remet les 10 dossiers de démo d'origine. */
  reinitialiser() {
    try {
      window.localStorage.removeItem(CLE);
    } catch {
      /* ignore */
    }
    this.dossiers = null;
  }

  private trouver(id: number): Dossier {
    const d = this.liste().find((x) => x.id === id);
    if (!d) throw ApiError.depuisHttp(404, 'INTROUVABLE', `Dossier #${id} introuvable.`);
    return d;
  }

  private remplacer(d: Dossier) {
    this.dossiers = this.liste().map((x) => (x.id === d.id ? d : x));
    this.sauver();
  }

  async getDossiers(filtres: { statut?: string; recherche?: string } = {}): Promise<Dossier[]> {
    await attendre();
    return this.liste()
      .filter((d) => !filtres.statut || d.statut === filtres.statut)
      .filter((d) => !filtres.recherche || correspond(d, filtres.recherche));
  }

  async getDossier(id: number): Promise<Dossier> {
    await attendre(200);
    return this.trouver(id);
  }

  async creerDossier(demande: DemandeArrivee, role: Role): Promise<Dossier> {
    await attendre();
    if (role !== CREATEUR) throw ApiError.validation("Seuls les RH peuvent créer une demande d'arrivée.");
    const doublon = this.liste().some(
      (d) => d.email.toLowerCase() === demande.email.toLowerCase() && d.statut !== 'FERME',
    );
    if (doublon) throw ApiError.validation('Un dossier actif existe déjà avec cet email.');

    const maintenant = maintenantSQL();
    const id = this.liste().reduce((max, d) => Math.max(max, d.id), 0) + 1;
    const dossier: Dossier = {
      id,
      nom: demande.nom,
      prenom: demande.prenom,
      email: demande.email,
      poste: demande.poste ?? '',
      service: demande.service ?? '',
      managerNom: demande.managerNom ?? '',
      dateArrivee: demande.dateArrivee,
      materiel: demande.materiel ?? [],
      commentaire: demande.commentaire ?? null,
      demandeDepart: null,
      statut: 'DEMANDE_CREEE',
      dateDepart: null,
      historique: [
        { statut: 'DEMANDE_CREEE', role, auteur: null, commentaire: demande.commentaire ?? null, date: maintenant },
      ],
      acces: [],
      createdAt: maintenant,
      updatedAt: maintenant,
    };
    this.dossiers = [dossier, ...this.liste()];
    this.sauver();
    return dossier;
  }

  async creerMembre(demande: DemandeArrivee, role: Role): Promise<{ dossier: Dossier; identifiants: Identifiants }> {
    if (!(await emailDisponible(demande.email))) {
      throw ApiError.validation('Un compte utilise déjà cette adresse e-mail.');
    }
    const dossier = await this.creerDossier(demande, role);
    const identifiants = await creerCompteEmploye(dossier);
    return { dossier, identifiants };
  }

  async changerEtape(id: number, cible: Statut, role: Role, p: ParametresEtape = {}): Promise<Dossier> {
    await attendre();
    const actuel = this.trouver(id);
    if (!transitionValide(actuel.statut, cible, role)) throw ApiError.transitionInvalide();
    if (cible === 'EN_PAUSE_INVESTISSEMENT' && !p.commentaire?.trim()) {
      throw ApiError.validation('Le motif de la mise en pause est obligatoire.');
    }
    if (cible === 'DEPART_DECLARE' && !p.dateDepart) {
      throw ApiError.validation('La date de départ est obligatoire.');
    }
    if (cible === 'FERME' && p.materielRestitue !== true) {
      throw ApiError.validation('Le matériel doit être restitué avant la fermeture.');
    }
    const maintenant = maintenantSQL();
    const maj: Dossier = {
      ...actuel,
      statut: cible,
      dateDepart: p.dateDepart ?? actuel.dateDepart,
      demandeDepart: cible === 'DEPART_DECLARE' ? null : (actuel.demandeDepart ?? null),
      updatedAt: maintenant,
      historique: [
        ...actuel.historique,
        { statut: cible, role, auteur: null, commentaire: p.commentaire ?? null, date: maintenant },
      ],
    };
    this.remplacer(maj);
    return maj;
  }

  async getIdentifiants(id: number, role: Role): Promise<IdentifiantsEmploye> {
    if (role !== CREATEUR) throw ApiError.validation('Seuls les RH peuvent consulter les identifiants.');
    const r = await identifiantsEmploye(id);
    if (!r) throw ApiError.depuisHttp(404, 'INTROUVABLE', "Aucun compte employé n'est lié à ce dossier.");
    return r;
  }

  async reinitialiserMdp(id: number, role: Role): Promise<IdentifiantsEmploye> {
    if (role !== CREATEUR) throw ApiError.validation('Seuls les RH peuvent réinitialiser un mot de passe.');
    return reinitialiserMdpEmploye(id);
  }

  async demanderDepart(id: number, date: string | null, motif: string | null): Promise<Dossier> {
    await attendre();
    const actuel = this.trouver(id);
    if (date) {
      if (actuel.statut !== 'MANAGER_INFORME') {
        throw ApiError.validation('Une demande de départ est possible seulement quand votre arrivée est terminée.');
      }
      if (date < maintenantSQL().slice(0, 10)) throw ApiError.validation('La date ne peut pas être passée.');
    }
    const maj: Dossier = {
      ...actuel,
      demandeDepart: date ? { date, motif: motif?.trim() || null, le: maintenantSQL() } : null,
      updatedAt: maintenantSQL(),
    };
    this.remplacer(maj);
    return maj;
  }

  async supprimerDossier(id: number, role: Role): Promise<void> {
    await attendre();
    if (role !== CREATEUR) throw ApiError.validation('Seuls les RH peuvent supprimer un membre.');
    this.trouver(id);
    this.dossiers = this.liste().filter((d) => d.id !== id);
    this.sauver();
    await supprimerCompteEmploye(id);
  }

  async getAcces(id: number): Promise<Acces[]> {
    await attendre(150);
    return this.trouver(id).acces;
  }

  async majAcces(id: number, type: string, etat: EtatAcces, role: Role): Promise<Acces[]> {
    await attendre(80);
    if (role !== 'IT') throw ApiError.validation("Seule l'IT peut gérer les accès.");
    const d = this.trouver(id);
    const maintenant = maintenantSQL();
    const existe = d.acces.some((a) => a.type === type);
    const acces: Acces[] = existe
      ? d.acces.map((a) => (a.type === type ? { ...a, etat, date: maintenant } : a))
      : [
          ...d.acces,
          { id: id * 10 + d.acces.length + 1, type, etat, identifiant: identifiant(d, type), date: maintenant },
        ];
    this.remplacer({ ...d, acces, updatedAt: maintenant });
    return acces;
  }
}

function identifiant(d: Dossier, type: string): string {
  const base = `${d.prenom}.${d.nom}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-');
  if (type === 'MAIL') return d.email || `${base}@flaktgroup.example`;
  if (type === 'AD') return base;
  return `${base}-${type.toLowerCase()}`;
}
