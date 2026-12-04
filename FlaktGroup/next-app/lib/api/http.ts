// Implémentation réelle : appelle l'API du serveur (app/api/route.ts, base PostgreSQL).
// Le jeton de session est envoyé dans l'en-tête Authorization.
// Enveloppe attendue :
//   { "success": true,  "data": ..., "error": null }
//   { "success": false, "data": null, "error": { "code": "...", "message": "..." } }
// Une réponse « brute » (data directement à la racine) est aussi acceptée.
import { config } from '../config';
import {
  demandeVersJson,
  estObjet,
  normaliserAcces,
  normaliserDossier,
  toBool,
  toInt,
  toObjList,
  toStrOrNull,
} from '../normalisation';
import type { Acces, DemandeArrivee, Dossier, EtatAcces, ParametresEtape, Role, Statut } from '../types';
import { lireJeton } from '../session';
import type { Identifiants, IdentifiantsEmploye } from '../auth';
import { ApiError } from './erreurs';
import type { ApiService, MembreCree } from './service';

export class HttpApi implements ApiService {
  private baseUrl: string;
  private timeoutMs: number;

  constructor(baseUrl = config.apiUrl, timeoutMs = config.timeoutMs) {
    this.baseUrl = baseUrl;
    this.timeoutMs = timeoutMs;
  }

  // ------------------------------------------------------------------ endpoints

  async getDossiers(filtres: { statut?: string; recherche?: string } = {}): Promise<Dossier[]> {
    const params: Record<string, string> = {};
    if (filtres.statut) params.statut = filtres.statut;
    if (filtres.recherche) params.q = filtres.recherche;
    return this.listeDossiers(await this.get('dossiers', params));
  }

  async getDossier(id: number): Promise<Dossier> {
    const data = await this.get('dossiers', { id: String(id) });
    if (estObjet(data) && estObjet(data.dossier)) return normaliserDossier(data.dossier);
    if (estObjet(data) && 'nom' in data) return normaliserDossier(data);
    // Le PHP a renvoyé une liste (paramètre id ignoré) : on filtre ici.
    const trouve = this.listeDossiers(data).find((d) => d.id === id);
    if (!trouve) throw ApiError.depuisHttp(404, 'INTROUVABLE', `Dossier #${id} introuvable.`);
    return trouve;
  }

  async creerDossier(demande: DemandeArrivee, role: Role): Promise<Dossier> {
    const data = await this.post('creer', { ...demandeVersJson(demande), role }, role);
    return this.dossierOuRechargement(data);
  }

  /** Crée le dossier ET le compte employé (le serveur renvoie les identifiants temporaires). */
  async creerMembre(demande: DemandeArrivee, role: Role): Promise<MembreCree> {
    const data = await this.post('creer', { ...demandeVersJson(demande), role }, role);
    const dossier = await this.dossierOuRechargement(data);
    const brut: Record<string, unknown> = estObjet(data) && estObjet(data.identifiants) ? data.identifiants : {};
    return {
      dossier,
      identifiants: { email: String(brut.email ?? dossier.email), motDePasse: String(brut.motDePasse ?? '') },
      emailEnvoi:
        estObjet(data) && estObjet(data.email)
          ? { envoye: data.email.envoye === true, erreur: data.email.erreur ? String(data.email.erreur) : null }
          : { envoye: false, erreur: "Le serveur n'a pas indiqué si l'e-mail a été envoyé." },
    };
  }

  async changerEtape(id: number, cible: Statut, role: Role, p: ParametresEtape = {}): Promise<Dossier> {
    const corps: Record<string, unknown> = {
      id,
      // les deux clés pour s'adapter au nom choisi côté PHP
      statut: cible,
      statut_cible: cible,
      role,
    };
    if (p.commentaire) corps.commentaire = p.commentaire;
    if (p.dateDepart) corps.date_depart = p.dateDepart;
    if (p.materielRestitue !== undefined && p.materielRestitue !== null) {
      corps.materiel_restitue = p.materielRestitue;
    }
    const data = await this.post('etape', corps, role);
    return this.dossierOuRechargement(data, id);
  }

  async getIdentifiants(id: number): Promise<IdentifiantsEmploye> {
    return this.identifiantsDepuis(await this.get('identifiants', { id: String(id) }));
  }

  private identifiantsDepuis(data: unknown): IdentifiantsEmploye {
    const b: Record<string, unknown> = estObjet(data) ? data : {};
    return {
      email: String(b.email ?? ''),
      motDePasse: b.motDePasse ? String(b.motDePasse) : null,
      temporaire: Boolean(b.temporaire),
    };
  }

  async demanderDepart(id: number, date: string | null, motif: string | null): Promise<Dossier> {
    const data = await this.post('demande-depart', date ? { id, date, motif } : { id, annuler: true });
    return this.dossierOuRechargement(data);
  }

  async supprimerDossier(id: number, role: Role): Promise<void> {
    await this.post('supprimer', { id, role }, role);
  }

  async getAcces(id: number): Promise<Acces[]> {
    return this.listeAcces(await this.get('acces', { id: String(id) }));
  }

  async majAcces(id: number, type: string, etat: EtatAcces, role: Role): Promise<Acces[]> {
    const data = await this.post('acces', { id, type, etat, role }, role);
    const liste = this.listeAcces(data);
    // Si le PHP ne renvoie pas la liste à jour, on la recharge.
    return liste.length ? liste : this.getAcces(id);
  }

  // ------------------------------------------------------------------ conversions

  private listeDossiers(data: unknown): Dossier[] {
    let liste: unknown = data;
    if (estObjet(data) && data.dossiers !== undefined) liste = data.dossiers;
    if (estObjet(liste)) liste = [liste];
    return toObjList(liste).map(normaliserDossier);
  }

  private listeAcces(data: unknown): Acces[] {
    const liste = estObjet(data) && data.acces !== undefined ? data.acces : data;
    return toObjList(liste).map(normaliserAcces);
  }

  /** Le PHP peut renvoyer le dossier complet, ou seulement {"id": 12}. */
  private async dossierOuRechargement(data: unknown, idConnu?: number): Promise<Dossier> {
    if (estObjet(data)) {
      const obj = estObjet(data.dossier) ? data.dossier : data;
      if ('nom' in obj && 'statut' in obj) return normaliserDossier(obj);
      const id = toInt(obj.id, idConnu ?? 0);
      if (id > 0) return this.getDossier(id);
    }
    if (idConnu) return this.getDossier(idConnu);
    throw ApiError.format("Le serveur n'a pas renvoyé le dossier.");
  }

  // ------------------------------------------------------------------ HTTP

  private url(action: string, params: Record<string, string> = {}): string {
    const origine = typeof window !== 'undefined' ? window.location.href : 'http://localhost/';
    const u = new URL(this.baseUrl, origine);
    u.searchParams.set('action', action);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    return u.toString();
  }

  private entetes(extra: Record<string, string> = {}): Record<string, string> {
    const jeton = typeof window !== 'undefined' ? lireJeton() : null;
    return { Accept: 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}), ...extra };
  }

  get(action: string, params?: Record<string, string>) {
    return this.envoyer(this.url(action, params), { method: 'GET', headers: this.entetes() });
  }

  post(action: string, corps: Record<string, unknown>, role?: Role) {
    return this.envoyer(this.url(action), {
      method: 'POST',
      headers: this.entetes({
        'Content-Type': 'application/json; charset=utf-8',
        ...(role ? { 'X-Role': role } : {}),
      }),
      body: JSON.stringify(corps),
    });
  }

  private async envoyer(url: string, init: RequestInit): Promise<unknown> {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), this.timeoutMs);
    let res: Response;
    try {
      res = await fetch(url, { ...init, signal: ctrl.signal });
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') throw ApiError.timeout();
      console.error('[API] Erreur réseau', e);
      throw ApiError.reseau();
    } finally {
      clearTimeout(minuteur);
    }

    const texte = (await res.text()).trim();
    let corps: unknown = null;
    if (texte) {
      try {
        corps = JSON.parse(texte);
      } catch {
        // Souvent un warning PHP ou une page HTML d'erreur avant le JSON.
        const extrait = texte.length > 200 ? `${texte.slice(0, 200)}…` : texte;
        console.error(`[API] Réponse non JSON (${res.status})`, extrait);
        if (res.status >= 500) throw ApiError.depuisHttp(res.status);
        throw ApiError.format(extrait);
      }
    }

    if (estObjet(corps)) {
      const aEnveloppe = 'success' in corps;
      const ok = !aEnveloppe || toBool(corps.success);
      const err = corps.error;
      if (!ok || res.status >= 400 || (!aEnveloppe && err !== undefined && err !== null && err !== false)) {
        let code: string | null = null;
        let message: string | null = null;
        if (estObjet(err)) {
          code = toStrOrNull(err.code);
          message = toStrOrNull(err.message);
        } else {
          message = toStrOrNull(err) ?? toStrOrNull(corps.message);
        }
        throw ApiError.depuisHttp(res.status >= 400 ? res.status : 400, code, message);
      }
      return aEnveloppe ? corps.data : corps;
    }

    if (res.status >= 400) throw ApiError.depuisHttp(res.status);
    return corps;
  }
}
