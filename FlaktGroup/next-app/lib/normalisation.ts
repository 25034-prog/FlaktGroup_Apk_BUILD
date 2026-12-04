// Conversions tolérantes pour les réponses PHP/MySQL :
// nombres en chaîne ("12"), listes en JSON encodé ou "a, b", clés snake_case.
import { ROLES, TOUS_STATUTS } from './referentiel';
import type { Acces, DemandeArrivee, Dossier, EtatAcces, Evenement, Role, Statut } from './types';

type Brut = Record<string, unknown>;

export const toInt = (v: unknown, defaut = 0): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.trunc(v);
  const n = parseInt(String(v ?? '').trim(), 10);
  return Number.isNaN(n) ? defaut : n;
};

export const toStr = (v: unknown, defaut = ''): string =>
  v === null || v === undefined ? defaut : String(v);

export const toStrOrNull = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s : null;
};

export const toBool = (v: unknown): boolean => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  const s = String(v ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'oui';
};

export function toStringList(v: unknown): string[] {
  if (v === null || v === undefined) return [];
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === 'string') {
    const s = v.trim();
    if (!s) return [];
    if (s.startsWith('[')) {
      try {
        return toStringList(JSON.parse(s));
      } catch {
        /* découpage par virgule ci-dessous */
      }
    }
    return s.split(',').map((x) => x.trim()).filter(Boolean);
  }
  return [];
}

export function toObjList(v: unknown): Brut[] {
  if (typeof v === 'string') {
    try {
      return toObjList(JSON.parse(v));
    } catch {
      return [];
    }
  }
  if (Array.isArray(v)) return v.filter((x): x is Brut => !!x && typeof x === 'object');
  return [];
}

export const estObjet = (v: unknown): v is Brut =>
  !!v && typeof v === 'object' && !Array.isArray(v);

export function parseStatut(v: unknown): Statut {
  const s = String(v ?? '').trim().toUpperCase();
  return (TOUS_STATUTS as string[]).includes(s) ? (s as Statut) : 'DEMANDE_CREEE';
}

export function parseRole(v: unknown): Role | null {
  const s = String(v ?? '').trim().toUpperCase();
  return (ROLES as string[]).includes(s) ? (s as Role) : null;
}

function parseEtat(v: unknown): EtatAcces {
  const s = String(v ?? '').trim().toUpperCase();
  return s === 'DESACTIVE' || s === 'SUPPRIME' ? s : 'ACTIF';
}

export function normaliserEvenement(b: Brut): Evenement {
  return {
    statut: parseStatut(b.statut),
    role: parseRole(b.role),
    auteur: toStrOrNull(b.auteur),
    commentaire: toStrOrNull(b.commentaire),
    date: toStrOrNull(b.date ?? b.created_at),
  };
}

export function normaliserAcces(b: Brut): Acces {
  return {
    id: b.id === null || b.id === undefined ? null : toInt(b.id),
    type: toStr(b.type, 'AUTRE').toUpperCase(),
    etat: parseEtat(b.etat),
    identifiant: toStrOrNull(b.identifiant),
    date: toStrOrNull(b.date ?? b.updated_at),
  };
}

export function normaliserDossier(b: Brut): Dossier {
  const historique = toObjList(b.historique)
    .map(normaliserEvenement)
    .sort((a, c) => (a.date ?? '').localeCompare(c.date ?? ''));
  const dd: Brut = estObjet(b.demandeDepart) ? b.demandeDepart : {};
  return {
    id: toInt(b.id),
    nom: toStr(b.nom),
    prenom: toStr(b.prenom),
    email: toStr(b.email),
    poste: toStr(b.poste),
    service: toStr(b.service),
    managerNom: toStr(b.manager_nom ?? b.managerNom ?? b.manager),
    statut: parseStatut(b.statut),
    dateArrivee: toStrOrNull(b.date_arrivee ?? b.dateArrivee),
    dateDepart: toStrOrNull(b.date_depart ?? b.dateDepart),
    materiel: toStringList(b.materiel),
    commentaire: toStrOrNull(b.commentaire),
    demandeDepart: toStrOrNull(b.depart_demande_date ?? dd.date)
      ? {
          date: toStr(b.depart_demande_date ?? dd.date),
          motif: toStrOrNull(b.depart_demande_motif ?? dd.motif),
          le: toStrOrNull(b.depart_demande_le ?? dd.le),
        }
      : null,
    historique,
    acces: toObjList(b.acces).map(normaliserAcces),
    createdAt: toStrOrNull(b.created_at ?? b.createdAt),
    updatedAt: toStrOrNull(b.updated_at ?? b.updatedAt),
  };
}

/** Corps envoyé à ?action=creer (snake_case, comme la base MySQL). */
export function demandeVersJson(d: DemandeArrivee): Brut {
  return {
    nom: d.nom,
    prenom: d.prenom,
    email: d.email,
    poste: d.poste ?? '',
    service: d.service ?? '',
    manager_nom: d.managerNom ?? '',
    date_arrivee: d.dateArrivee,
    materiel: d.materiel ?? [],
    commentaire: d.commentaire ?? null,
  };
}

// ---------- Helpers d'affichage ----------

export const nomComplet = (d: Dossier) => `${d.prenom} ${d.nom}`.trim();

export const initiales = (d: Dossier) =>
  `${d.prenom.charAt(0)}${d.nom.charAt(0)}`.toUpperCase() || '?';

export function dernierCommentaire(d: Dossier): string | null {
  for (let i = d.historique.length - 1; i >= 0; i--) {
    const c = d.historique[i].commentaire;
    if (c) return c;
  }
  return null;
}

export function correspond(d: Dossier, recherche: string): boolean {
  const q = recherche.trim().toLowerCase();
  if (!q) return true;
  return [d.nom, d.prenom, nomComplet(d), d.poste, d.service, d.managerNom, d.email].some((c) =>
    c.toLowerCase().includes(q),
  );
}

/** "Poste · Service", ou un texte par défaut si rien n'est encore renseigné. */
export const posteService = (d: Dossier) =>
  [d.poste, d.service].filter(Boolean).join(' · ') || 'Poste à définir';

export const derniereActivite = (d: Dossier): string | null =>
  d.updatedAt ?? d.historique[d.historique.length - 1]?.date ?? d.createdAt;
