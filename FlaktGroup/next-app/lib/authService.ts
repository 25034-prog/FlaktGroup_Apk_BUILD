// Connexion et gestion du compte : deux implémentations interchangeables.
//  - serveur  : comptes en base PostgreSQL via l'API (mode par défaut)
//  - local    : comptes dans le navigateur (mode démo, NEXT_PUBLIC_USE_MOCK=true)
import { api, versApiError } from './api';
import { HttpApi } from './api/http';
import {
  changerEmail as changerEmailLocal,
  changerMotDePasse as changerMotDePasseLocal,
  chargerComptes,
  ecrireSession,
  lireSession,
  verifier,
  type Compte,
  type RoleCompte,
} from './auth';
import { config } from './config';
import { estObjet, toStr } from './normalisation';
import { ecrireJeton, lireJeton } from './session';

export interface ResultatAuth {
  compte: Compte | null;
  erreur: string | null;
}

export interface AuthService {
  /** Session mémorisée (au chargement de la page). */
  restaurer(): Promise<Compte | null>;
  connexion(email: string, motDePasse: string): Promise<ResultatAuth>;
  deconnexion(): void;
  changerEmail(compte: Compte, motDePasse: string, nouvelEmail: string): Promise<ResultatAuth>;
  changerMotDePasse(compte: Compte, actuel: string, nouveau: string): Promise<ResultatAuth>;
}

// ------------------------------------------------------------------ mode navigateur

const MESSAGE_FERME = 'Votre compte a été fermé : vous n’avez plus accès à l’application.';

/** Mode démo : un employé dont le dossier est fermé ne peut plus se connecter. */
async function estFerme(c: Compte): Promise<boolean> {
  if (c.role !== 'EMPLOYE' || !c.dossierId) return false;
  try {
    return (await api.getDossier(c.dossierId)).statut === 'FERME';
  } catch {
    return false;
  }
}

const local: AuthService = {
  async restaurer() {
    const comptes = await chargerComptes();
    const session = lireSession();
    const c = session ? (comptes.find((x) => x.email === session) ?? null) : null;
    if (session && !c) ecrireSession(null);
    if (c && (await estFerme(c))) {
      ecrireSession(null);
      return null;
    }
    return c;
  },
  async connexion(email, motDePasse) {
    const c = await verifier(email, motDePasse);
    if (!c) return { compte: null, erreur: 'Adresse e-mail ou mot de passe incorrect.' };
    if (await estFerme(c)) return { compte: null, erreur: MESSAGE_FERME };
    ecrireSession(c.email);
    return { compte: c, erreur: null };
  },
  deconnexion() {
    ecrireSession(null);
  },
  async changerEmail(compte, motDePasse, nouvelEmail) {
    const r = await changerEmailLocal(compte.email, motDePasse, nouvelEmail);
    if (r.compte) ecrireSession(r.compte.email);
    return r;
  },
  async changerMotDePasse(compte, actuel, nouveau) {
    return changerMotDePasseLocal(compte.email, actuel, nouveau);
  },
};

// ------------------------------------------------------------------ mode serveur

const http = new HttpApi();

function compteDepuis(data: unknown): Compte | null {
  if (!estObjet(data)) return null;
  const email = toStr(data.email);
  if (!email) return null;
  return {
    email,
    nom: toStr(data.nom),
    role: toStr(data.role) as RoleCompte,
    dossierId: data.dossierId === undefined || data.dossierId === null ? undefined : Number(data.dossierId),
    mdpTemporaire: Boolean(data.mdpTemporaire),
  };
}

const serveur: AuthService = {
  async restaurer() {
    if (!lireJeton()) return null;
    try {
      return compteDepuis(await http.get('moi'));
    } catch {
      ecrireJeton(null);
      return null;
    }
  },
  async connexion(email, motDePasse) {
    try {
      const data = await http.post('connexion', { email, motDePasse });
      const jeton = estObjet(data) ? toStr(data.jeton) : '';
      const compte = estObjet(data) ? compteDepuis(data.compte) : null;
      if (!jeton || !compte) return { compte: null, erreur: 'Réponse du serveur invalide.' };
      ecrireJeton(jeton);
      return { compte, erreur: null };
    } catch (e) {
      return { compte: null, erreur: versApiError(e).message };
    }
  },
  deconnexion() {
    ecrireJeton(null);
  },
  async changerEmail(_compte, motDePasse, nouvelEmail) {
    try {
      const data = await http.post('changer-email', { motDePasse, nouvelEmail });
      const jeton = estObjet(data) ? toStr(data.jeton) : '';
      const compte = estObjet(data) ? compteDepuis(data.compte) : null;
      if (!jeton || !compte) return { compte: null, erreur: 'Réponse du serveur invalide.' };
      ecrireJeton(jeton);
      return { compte, erreur: null };
    } catch (e) {
      return { compte: null, erreur: versApiError(e).message };
    }
  },
  async changerMotDePasse(_compte, actuel, nouveau) {
    try {
      const data = await http.post('changer-mdp', { actuel, nouveau });
      const compte = estObjet(data) ? compteDepuis(data.compte) : null;
      if (!compte) return { compte: null, erreur: 'Réponse du serveur invalide.' };
      return { compte, erreur: null };
    } catch (e) {
      return { compte: null, erreur: versApiError(e).message };
    }
  },
};

export const authService: AuthService = config.useMock ? local : serveur;
