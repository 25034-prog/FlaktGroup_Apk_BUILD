-- ============================================================================
-- FläktGroup — Parcours d'arrivée (onboarding) — Schéma SQLite
-- Tâche 1 : demande RH → vérification matériel IT → pauses / investissements
--           → création du compte → activation → clôture.
-- Tâche 2 : s'appuie sur `demandes_investissement` (validation + suivi),
--           `historique` et `relances` (voir README, section « Liaison Tâche 2 »).
-- Toutes les dates/horodatages sont stockés en UTC au format ISO 8601.
-- Les dates « calendaires » (date d'arrivée) sont au format AAAA-MM-JJ.
-- ============================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_version (
  version     INTEGER PRIMARY KEY,
  applique_le TEXT NOT NULL
);

-- Référentiel pays (pays où FläktGroup recrute) ------------------------------
CREATE TABLE IF NOT EXISTS pays (
  code           TEXT PRIMARY KEY,               -- ISO 3166-1 alpha-2
  nom            TEXT NOT NULL,
  drapeau        TEXT NOT NULL,
  fuseau_defaut  TEXT NOT NULL,                  -- IANA, ex. Europe/Paris
  langue_defaut  TEXT NOT NULL                   -- ISO 639-1, ex. fr
);

-- Acteurs (profils utilisateurs de l'application) ----------------------------
CREATE TABLE IF NOT EXISTS utilisateurs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  nom        TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  role       TEXT NOT NULL CHECK (role IN ('RH','IT','MANAGER','ADMIN')),
  pays_code  TEXT REFERENCES pays(code),
  fuseau     TEXT NOT NULL DEFAULT 'Europe/Paris',  -- fuseau d'affichage préféré
  langue     TEXT NOT NULL DEFAULT 'fr',
  actif      INTEGER NOT NULL DEFAULT 1
);

-- Dossier d'arrivée (une demande de création de compte) -----------------------
CREATE TABLE IF NOT EXISTS dossiers (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  reference             TEXT NOT NULL UNIQUE,     -- ONB-2026-0001
  -- Collaborateur arrivant
  prenom                TEXT NOT NULL,
  nom                   TEXT NOT NULL,
  email_perso           TEXT,
  poste                 TEXT NOT NULL,
  departement           TEXT NOT NULL,
  site                  TEXT NOT NULL,
  pays_code             TEXT NOT NULL REFERENCES pays(code),
  fuseau                TEXT NOT NULL,
  langue                TEXT NOT NULL,
  date_arrivee          TEXT NOT NULL,            -- AAAA-MM-JJ
  priorite              TEXT NOT NULL DEFAULT 'NORMALE' CHECK (priorite IN ('NORMALE','HAUTE')),
  commentaire           TEXT,
  -- Acteurs
  demandeur_id          INTEGER NOT NULL REFERENCES utilisateurs(id),  -- RH
  manager_id            INTEGER REFERENCES utilisateurs(id),
  responsable_it_id     INTEGER REFERENCES utilisateurs(id),
  -- Cycle de vie
  statut                TEXT NOT NULL DEFAULT 'DEMANDE_CREEE'
                        CHECK (statut IN ('DEMANDE_CREEE','VERIF_MATERIEL','EN_PAUSE','COMPTE_CREE','ACTIF','CLOTURE')),
  sous_etape            TEXT NOT NULL DEFAULT 'SOUMISE',
  statut_avant_pause    TEXT,                     -- pour reprendre au bon endroit
  motif_pause           TEXT,
  motif_cloture         TEXT,
  statut_depuis         TEXT NOT NULL,            -- horodatage du dernier changement de statut
  -- Compte créé
  compte_identifiant    TEXT UNIQUE,
  compte_email          TEXT UNIQUE,
  compte_cree_le        TEXT,
  active_le             TEXT,
  cloture_le            TEXT,
  cree_le               TEXT NOT NULL,
  maj_le                TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dossiers_statut ON dossiers(statut);
CREATE INDEX IF NOT EXISTS idx_dossiers_pays   ON dossiers(pays_code);

-- Lignes de matériel à vérifier/fournir --------------------------------------
CREATE TABLE IF NOT EXISTS lignes_materiel (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier_id        INTEGER NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
  type              TEXT NOT NULL,                -- PC_PORTABLE, ECRAN, ...
  libelle           TEXT NOT NULL,
  quantite          INTEGER NOT NULL DEFAULT 1 CHECK (quantite BETWEEN 1 AND 50),
  statut            TEXT NOT NULL DEFAULT 'A_VERIFIER'
                    CHECK (statut IN ('A_VERIFIER','DISPONIBLE','RESERVE','A_COMMANDER','COMMANDE','LIVRE','INDISPONIBLE')),
  cout_estime       REAL,                         -- en EUR, utile pour l'investissement
  commentaire       TEXT,
  investissement_id INTEGER REFERENCES demandes_investissement(id) ON DELETE SET NULL,
  maj_le            TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lignes_dossier ON lignes_materiel(dossier_id);

-- Demandes d'investissement (créées en Tâche 1, validées/suivies en Tâche 2) --
CREATE TABLE IF NOT EXISTS demandes_investissement (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  reference       TEXT NOT NULL UNIQUE,           -- INV-2026-0001
  dossier_id      INTEGER NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
  montant_estime  REAL NOT NULL CHECK (montant_estime >= 0),
  devise          TEXT NOT NULL DEFAULT 'EUR',
  justification   TEXT NOT NULL,
  statut          TEXT NOT NULL DEFAULT 'SOUMISE'
                  CHECK (statut IN ('SOUMISE','EN_VALIDATION','APPROUVEE','REFUSEE','ANNULEE')),
  source          TEXT NOT NULL DEFAULT 'TACHE1',
  demandeur_id    INTEGER NOT NULL REFERENCES utilisateurs(id),
  valideur_id     INTEGER REFERENCES utilisateurs(id),
  commentaire_decision TEXT,
  ref_suivi_externe    TEXT,                      -- n° de commande / ticket côté Tâche 2
  cree_le         TEXT NOT NULL,
  decide_le       TEXT,
  maj_le          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inv_dossier ON demandes_investissement(dossier_id);
CREATE INDEX IF NOT EXISTS idx_inv_statut  ON demandes_investissement(statut);

-- Relances ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS relances (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier_id        INTEGER NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
  auteur_id         INTEGER NOT NULL REFERENCES utilisateurs(id),
  destinataire_role TEXT NOT NULL CHECK (destinataire_role IN ('RH','IT','MANAGER','ADMIN')),
  destinataire_id   INTEGER REFERENCES utilisateurs(id),
  canal             TEXT NOT NULL DEFAULT 'EMAIL' CHECK (canal IN ('EMAIL','TEAMS','TELEPHONE')),
  message           TEXT NOT NULL,
  statut_dossier    TEXT NOT NULL,                -- statut au moment de la relance
  echeance          TEXT NOT NULL,                -- AAAA-MM-JJ : réponse attendue (jours ouvrés)
  cree_le           TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_relances_dossier ON relances(dossier_id);

-- Historique (journal immuable de tous les événements) ------------------------
CREATE TABLE IF NOT EXISTS historique (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier_id    INTEGER NOT NULL REFERENCES dossiers(id) ON DELETE CASCADE,
  horodatage    TEXT NOT NULL,
  acteur_id     INTEGER REFERENCES utilisateurs(id),
  type          TEXT NOT NULL CHECK (type IN ('CREATION','MODIFICATION','TRANSITION','MATERIEL','INVESTISSEMENT','RELANCE','COMMENTAIRE')),
  statut_avant  TEXT,
  statut_apres  TEXT,
  sous_etape    TEXT,
  message       TEXT NOT NULL,
  details       TEXT                              -- JSON libre
);
CREATE INDEX IF NOT EXISTS idx_hist_dossier ON historique(dossier_id, horodatage);
