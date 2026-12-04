// Connexion à la base PostgreSQL (Neon) — code exécuté UNIQUEMENT côté serveur.
// L'adresse de la base est fournie par Vercel (intégration Neon) dans DATABASE_URL.
import { neon } from '@neondatabase/serverless';
import { hasherMdp } from './securite';

// Requête SQL paramétrée : sql()`SELECT ... WHERE id = ${id}` → liste de lignes.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sql = (morceaux: TemplateStringsArray, ...valeurs: unknown[]) => Promise<Record<string, any>[]>;
let _sql: Sql | null = null;

export function sql(): Sql {
  if (!_sql) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) {
      throw new Error(
        "Base de données non configurée : la variable DATABASE_URL est absente (Vercel → Storage → Neon, ou .env.local en local).",
      );
    }
    _sql = neon(url) as unknown as Sql;
  }
  return _sql;
}

/** Comptes créés automatiquement au premier lancement. */
const COMPTES_INITIAUX = [
  { email: 'rh@supnum.mr', motDePasse: 'Rh@2026!', nom: 'Ressources humaines', role: 'RH' },
  { email: 'it@supnum.mr', motDePasse: 'It@2026!', nom: 'Support informatique', role: 'IT' },
  { email: 'manager@supnum.mr', motDePasse: 'Manager@2026!', nom: 'Manager', role: 'MANAGER' },
];

let initialisation: Promise<void> | null = null;

/** Crée les tables si elles n'existent pas, puis les 3 comptes de départ si la base est vide. */
export function initialiser(): Promise<void> {
  if (!initialisation) {
    initialisation = (async () => {
      const q = sql();
      await q`CREATE TABLE IF NOT EXISTS dossiers (
        id SERIAL PRIMARY KEY,
        nom TEXT NOT NULL,
        prenom TEXT NOT NULL,
        email TEXT NOT NULL,
        poste TEXT NOT NULL DEFAULT '',
        service TEXT NOT NULL DEFAULT '',
        manager_nom TEXT NOT NULL DEFAULT '',
        statut TEXT NOT NULL DEFAULT 'DEMANDE_CREEE',
        date_arrivee DATE NOT NULL,
        date_depart DATE NULL,
        materiel JSONB NOT NULL DEFAULT '[]'::jsonb,
        commentaire TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await q`CREATE TABLE IF NOT EXISTS historique (
        id SERIAL PRIMARY KEY,
        dossier_id INT NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
        statut TEXT NOT NULL,
        role TEXT NOT NULL,
        commentaire TEXT NULL,
        "date" TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await q`CREATE TABLE IF NOT EXISTS acces (
        id SERIAL PRIMARY KEY,
        dossier_id INT NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        etat TEXT NOT NULL DEFAULT 'ACTIF',
        identifiant TEXT NULL,
        "date" TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (dossier_id, type)
      )`;
      await q`CREATE TABLE IF NOT EXISTS comptes (
        email TEXT PRIMARY KEY,
        hash TEXT NOT NULL,
        nom TEXT NOT NULL,
        role TEXT NOT NULL,
        dossier_id INT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
        mdp_temporaire BOOLEAN NOT NULL DEFAULT false
      )`;
      // Demande de départ faite par l'employé (ajoutée après la première version)
      await q`ALTER TABLE dossiers ADD COLUMN IF NOT EXISTS depart_demande_date DATE NULL`;
      await q`ALTER TABLE dossiers ADD COLUMN IF NOT EXISTS depart_demande_motif TEXT NULL`;
      await q`ALTER TABLE dossiers ADD COLUMN IF NOT EXISTS depart_demande_le TIMESTAMPTZ NULL`;
      // Mot de passe temporaire conservé pour les RH (effacé quand l'employé choisit le sien)
      await q`ALTER TABLE comptes ADD COLUMN IF NOT EXISTS mdp_initial TEXT NULL`;
      const n = await q`SELECT COUNT(*)::int AS n FROM comptes`;
      if (Number(n[0]?.n ?? 0) === 0) {
        for (const c of COMPTES_INITIAUX) {
          await q`INSERT INTO comptes (email, hash, nom, role)
                  VALUES (${c.email}, ${hasherMdp(c.motDePasse)}, ${c.nom}, ${c.role})
                  ON CONFLICT (email) DO NOTHING`;
        }
      }
    })().catch((e) => {
      initialisation = null; // on réessaiera à la requête suivante
      throw e;
    });
  }
  return initialisation;
}
