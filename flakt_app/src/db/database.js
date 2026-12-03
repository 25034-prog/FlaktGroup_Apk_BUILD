'use strict';
/**
 * Connexion SQLite (module natif `node:sqlite`, Node ≥ 22.5 — aucune dépendance),
 * application du schéma, référentiels et helper de transaction.
 */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { PAYS } = require('../domain/referentiels');

const VERSION_SCHEMA = 1;
const SCHEMA = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

/**
 * Ouvre (et initialise si besoin) la base.
 * @param {string} fichier chemin du fichier ou ':memory:' (tests)
 */
function ouvrirBase(fichier = ':memory:') {
  if (fichier !== ':memory:') fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const db = new DatabaseSync(fichier);
  db.exec('PRAGMA foreign_keys = ON;');
  if (fichier !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  db.prepare('INSERT OR IGNORE INTO schema_version (version, applique_le) VALUES (?, ?)')
    .run(VERSION_SCHEMA, new Date().toISOString());
  const insPays = db.prepare(`INSERT INTO pays (code, nom, drapeau, fuseau_defaut, langue_defaut)
    VALUES (:code, :nom, :drapeau, :fuseau, :langue)
    ON CONFLICT(code) DO UPDATE SET nom = excluded.nom, drapeau = excluded.drapeau,
      fuseau_defaut = excluded.fuseau_defaut, langue_defaut = excluded.langue_defaut`);
  transaction(db, () => PAYS.forEach((p) => insPays.run(p)));
  return db;
}

const profondeurs = new WeakMap();

/**
 * Exécute `fn` dans une transaction (imbriquable via SAVEPOINT).
 * Tout est annulé si `fn` lève une exception.
 */
function transaction(db, fn) {
  const niveau = profondeurs.get(db) || 0;
  const sp = `sp_${niveau}`;
  db.exec(niveau === 0 ? 'BEGIN IMMEDIATE' : `SAVEPOINT ${sp}`);
  profondeurs.set(db, niveau + 1);
  try {
    const resultat = fn();
    db.exec(niveau === 0 ? 'COMMIT' : `RELEASE ${sp}`);
    return resultat;
  } catch (e) {
    db.exec(niveau === 0 ? 'ROLLBACK' : `ROLLBACK TO ${sp}; RELEASE ${sp}`);
    throw e;
  } finally {
    profondeurs.set(db, niveau);
  }
}

module.exports = { ouvrirBase, transaction, VERSION_SCHEMA };
