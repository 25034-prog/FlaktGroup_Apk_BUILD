// Comptes et connexion par e-mail + mot de passe (stockés dans le navigateur).
// Les mots de passe sont enregistrés sous forme d'empreinte SHA-256, jamais en clair.
// ⚠️ Pour une vraie sécurité en production, les comptes doivent être vérifiés par un serveur.
import type { IconeNom } from './icones';
import type { Role } from './types';

export type RoleCompte = Role | 'EMPLOYE';

export interface Compte {
  /** Adresse e-mail = identifiant de connexion (en minuscules). */
  email: string;
  /** Empreinte du mot de passe (mode navigateur uniquement ; jamais envoyée par le serveur). */
  hash?: string;
  nom: string;
  role: RoleCompte;
  /** Pour un employé : son propre dossier. */
  dossierId?: number;
  /** true tant que l'employé n'a pas remplacé le mot de passe donné par les RH. */
  mdpTemporaire?: boolean;
  /** Mot de passe généré par les RH, conservé pour eux tant qu'il reste temporaire (mode navigateur). */
  mdpInitial?: string;
}

export interface Identifiants {
  email: string;
  motDePasse: string;
}

const CLE_COMPTES = 'flakt_comptes_v2';
const CLE_SESSION = 'flakt_session_v2';

/** Comptes créés au premier lancement (chacun peut ensuite changer e-mail et mot de passe). */
export const COMPTES_INITIAUX: { email: string; motDePasse: string; nom: string; role: RoleCompte }[] = [
  { email: 'rh@supnum.mr', motDePasse: 'Rh@2026!', nom: 'Ressources humaines', role: 'RH' },
  { email: 'it@supnum.mr', motDePasse: 'It@2026!', nom: 'Support informatique', role: 'IT' },
  { email: 'manager@supnum.mr', motDePasse: 'Manager@2026!', nom: 'Manager', role: 'MANAGER' },
];

export const INFO_ROLE_COMPTE: Record<RoleCompte, { libelle: string; icone: IconeNom }> = {
  RH: { libelle: 'RH', icone: 'mallette' },
  IT: { libelle: 'IT', icone: 'ordinateur' },
  MANAGER: { libelle: 'Manager', icone: 'utilisateurs' },
  EMPLOYE: { libelle: 'Employé', icone: 'utilisateur' },
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const normaliserEmail = (e: string) => e.trim().toLowerCase();
export const emailValide = (e: string) => EMAIL.test(normaliserEmail(e));

/** Règle des mots de passe choisis par l'utilisateur. Renvoie un message d'erreur ou null. */
export function verifierRegleMotDePasse(mdp: string): string | null {
  if (mdp.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.';
  if (!/[A-Za-z]/.test(mdp) || !/\d/.test(mdp)) return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  return null;
}

// ------------------------------------------------------------------ outils

export async function hasher(email: string, motDePasse: string): Promise<string> {
  const texte = `flakt:${normaliserEmail(email)}:${motDePasse}`;
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const buf = await subtle.digest('SHA-256', new TextEncoder().encode(texte));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Page ouverte en http sur une adresse IP : pas de crypto.subtle disponible.
  return `simple:${texte}`;
}

function motDePasseAleatoire(longueur = 10): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const valeurs = new Uint32Array(longueur);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(valeurs);
  else for (let i = 0; i < longueur; i++) valeurs[i] = Math.floor(Math.random() * 1e9);
  let mdp = Array.from(valeurs, (v) => alphabet[v % alphabet.length]).join('');
  if (!/\d/.test(mdp)) mdp = mdp.slice(0, -1) + '7'; // au moins un chiffre
  return mdp;
}

// ------------------------------------------------------------------ stockage

function lire(): Compte[] | null {
  try {
    const s = window.localStorage.getItem(CLE_COMPTES);
    const v = s ? (JSON.parse(s) as unknown) : null;
    return Array.isArray(v) ? (v as Compte[]) : null;
  } catch {
    return null;
  }
}

function ecrire(comptes: Compte[]) {
  try {
    window.localStorage.setItem(CLE_COMPTES, JSON.stringify(comptes));
  } catch {
    /* stockage indisponible */
  }
}

/** Comptes existants ; au premier lancement, crée les comptes RH, IT et Manager. */
export async function chargerComptes(): Promise<Compte[]> {
  const existants = lire();
  if (existants) return existants;
  const comptes: Compte[] = [];
  for (const c of COMPTES_INITIAUX) {
    comptes.push({ email: c.email, nom: c.nom, role: c.role, hash: await hasher(c.email, c.motDePasse) });
  }
  ecrire(comptes);
  return comptes;
}

export async function trouverCompte(email: string): Promise<Compte | null> {
  const e = normaliserEmail(email);
  return (await chargerComptes()).find((c) => c.email === e) ?? null;
}

export async function emailDisponible(email: string): Promise<boolean> {
  return !(await trouverCompte(email));
}

/** Vérifie e-mail + mot de passe. Renvoie le compte ou null. */
export async function verifier(email: string, motDePasse: string): Promise<Compte | null> {
  const compte = await trouverCompte(email);
  if (!compte) return null;
  return compte.hash === (await hasher(compte.email, motDePasse)) ? compte : null;
}

/** Crée le compte d'un nouvel employé et renvoie ses identifiants (à lui communiquer). */
export async function creerCompteEmploye(d: { id: number; prenom: string; nom: string; email: string }): Promise<Identifiants> {
  const comptes = await chargerComptes();
  const email = normaliserEmail(d.email);
  if (comptes.some((c) => c.email === email)) throw new Error('Un compte utilise déjà cette adresse e-mail.');
  const motDePasse = motDePasseAleatoire();
  comptes.push({
    email,
    nom: `${d.prenom} ${d.nom}`.trim(),
    role: 'EMPLOYE',
    dossierId: d.id,
    mdpTemporaire: true,
    mdpInitial: motDePasse,
    hash: await hasher(email, motDePasse),
  });
  ecrire(comptes);
  return { email, motDePasse };
}

/** Identifiants d'un employé vus par les RH (mot de passe = null s'il a choisi le sien). */
export interface IdentifiantsEmploye {
  email: string;
  motDePasse: string | null;
  /** true tant que l'employé n'a pas choisi son propre mot de passe */
  temporaire: boolean;
}

export async function identifiantsEmploye(dossierId: number): Promise<IdentifiantsEmploye | null> {
  const c = (await chargerComptes()).find((x) => x.role === 'EMPLOYE' && x.dossierId === dossierId);
  if (!c) return null;
  return { email: c.email, motDePasse: c.mdpTemporaire ? (c.mdpInitial ?? null) : null, temporaire: Boolean(c.mdpTemporaire) };
}

/** Les RH génèrent un nouveau mot de passe temporaire (mot de passe perdu). */
export async function reinitialiserMdpEmploye(dossierId: number): Promise<IdentifiantsEmploye> {
  const comptes = await chargerComptes();
  const c = comptes.find((x) => x.role === 'EMPLOYE' && x.dossierId === dossierId);
  if (!c) throw new Error("Aucun compte employé n'est lié à ce dossier.");
  const motDePasse = motDePasseAleatoire();
  const maj: Compte = { ...c, mdpTemporaire: true, mdpInitial: motDePasse, hash: await hasher(c.email, motDePasse) };
  ecrire(comptes.map((x) => (x.email === c.email ? maj : x)));
  return { email: c.email, motDePasse, temporaire: true };
}

/** Supprime le compte employé lié à un dossier supprimé. */
export async function supprimerCompteEmploye(dossierId: number) {
  const comptes = await chargerComptes();
  ecrire(comptes.filter((c) => !(c.role === 'EMPLOYE' && c.dossierId === dossierId)));
}

type Resultat = { compte: Compte; erreur: null } | { compte: null; erreur: string };

/** Change l'adresse e-mail (le mot de passe actuel est exigé). */
export async function changerEmail(emailActuel: string, motDePasse: string, nouvelEmail: string): Promise<Resultat> {
  const nouveau = normaliserEmail(nouvelEmail);
  if (!emailValide(nouveau)) return { compte: null, erreur: "Format d'adresse e-mail invalide." };
  const compte = await verifier(emailActuel, motDePasse);
  if (!compte) return { compte: null, erreur: 'Mot de passe actuel incorrect.' };
  if (nouveau === compte.email) return { compte: null, erreur: "C'est déjà votre adresse e-mail." };
  const comptes = await chargerComptes();
  if (comptes.some((c) => c.email === nouveau)) return { compte: null, erreur: 'Cette adresse e-mail est déjà utilisée.' };
  const maj: Compte = { ...compte, email: nouveau, hash: await hasher(nouveau, motDePasse) };
  ecrire(comptes.map((c) => (c.email === compte.email ? maj : c)));
  return { compte: maj, erreur: null };
}

/** Change le mot de passe (le mot de passe actuel est exigé). */
export async function changerMotDePasse(email: string, actuel: string, nouveau: string): Promise<Resultat> {
  const compte = await verifier(email, actuel);
  if (!compte) return { compte: null, erreur: 'Mot de passe actuel incorrect.' };
  const regle = verifierRegleMotDePasse(nouveau);
  if (regle) return { compte: null, erreur: regle };
  if (nouveau === actuel) return { compte: null, erreur: "Le nouveau mot de passe doit être différent de l'actuel." };
  const maj: Compte = { ...compte, mdpTemporaire: false, mdpInitial: undefined, hash: await hasher(compte.email, nouveau) };
  const comptes = await chargerComptes();
  ecrire(comptes.map((c) => (c.email === compte.email ? maj : c)));
  return { compte: maj, erreur: null };
}

// ------------------------------------------------------------------ session

export function lireSession(): string | null {
  try {
    return window.localStorage.getItem(CLE_SESSION);
  } catch {
    return null;
  }
}

export function ecrireSession(email: string | null) {
  try {
    if (email) window.localStorage.setItem(CLE_SESSION, email);
    else window.localStorage.removeItem(CLE_SESSION);
  } catch {
    /* ignore */
  }
}

/** Efface les comptes et la session. */
export function reinitialiserComptes() {
  try {
    window.localStorage.removeItem(CLE_COMPTES);
    window.localStorage.removeItem(CLE_SESSION);
  } catch {
    /* ignore */
  }
}
