// Mots de passe (scrypt + sel aléatoire) et jetons de session signés (HMAC-SHA256).
// Code exécuté UNIQUEMENT côté serveur.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';

export function hasherMdp(motDePasse: string): string {
  const sel = randomBytes(16).toString('hex');
  const empreinte = scryptSync(motDePasse, sel, 64).toString('hex');
  return `${sel}:${empreinte}`;
}

export function verifierMdp(motDePasse: string, stocke: string): boolean {
  const [sel, empreinte] = stocke.split(':');
  if (!sel || !empreinte) return false;
  const calcule = scryptSync(motDePasse, sel, 64);
  const reference = Buffer.from(empreinte, 'hex');
  return reference.length === calcule.length && timingSafeEqual(reference, calcule);
}

export function regleMotDePasse(mdp: string): string | null {
  if (mdp.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.';
  if (!/[A-Za-z]/.test(mdp) || !/\d/.test(mdp)) return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  return null;
}

export function motDePasseTemporaire(longueur = 10): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const octets = randomBytes(longueur);
  let mdp = Array.from(octets, (o) => alphabet[o % alphabet.length]).join('');
  if (!/\d/.test(mdp)) mdp = mdp.slice(0, -1) + '7';
  return mdp;
}

const secret = () => process.env.SESSION_SECRET || process.env.DATABASE_URL || 'flakt-secret-de-developpement';
const DUREE_MS = 7 * 24 * 3600 * 1000; // 7 jours

/** Jeton = charge (e-mail + expiration) en base64url + signature HMAC. */
export function creerJeton(email: string): string {
  const charge = Buffer.from(JSON.stringify({ email, exp: Date.now() + DUREE_MS })).toString('base64url');
  const signature = createHmac('sha256', secret()).update(charge).digest('base64url');
  return `${charge}.${signature}`;
}

/** Renvoie l'e-mail contenu dans un jeton valide, sinon null. */
export function lireJeton(jeton: string | null | undefined): string | null {
  if (!jeton) return null;
  const [charge, signature] = jeton.split('.');
  if (!charge || !signature) return null;
  const attendue = createHmac('sha256', secret()).update(charge).digest();
  const recue = Buffer.from(signature, 'base64url');
  if (attendue.length !== recue.length || !timingSafeEqual(attendue, recue)) return null;
  try {
    const { email, exp } = JSON.parse(Buffer.from(charge, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (!email || !exp || exp < Date.now()) return null;
    return email;
  } catch {
    return null;
  }
}
