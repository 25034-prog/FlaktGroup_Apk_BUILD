'use strict';
/**
 * Gestion des profils utilisateurs (acteurs RH, IT, Manager, Admin).
 * Couche indépendante de la Tâche 1 : la Tâche 2 l'utilise telle quelle.
 *
 * Authentification : volontairement simplifiée pour la démo (choix du profil
 * via un cookie). Pour brancher un vrai SSO, il suffit de remplacer
 * `utilisateurCourant()`.
 */
const { ROLES, fuseauValide, LANGUES } = require('../domain/referentiels');
const { ErreurValidation, ErreurIntrouvable } = require('../domain/erreurs');

const COOKIE_UTILISATEUR = 'flakt_uid';

function listerUtilisateurs(db, { role } = {}) {
  const lignes = role
    ? db.prepare('SELECT * FROM utilisateurs WHERE actif = 1 AND role = ? ORDER BY nom').all(role)
    : db.prepare('SELECT * FROM utilisateurs WHERE actif = 1 ORDER BY role, nom').all();
  return lignes.map(enrichir);
}

function trouverUtilisateur(db, id) {
  const u = db.prepare('SELECT * FROM utilisateurs WHERE id = ?').get(Number(id));
  return u ? enrichir(u) : null;
}

function enrichir(u) {
  return { ...u, roleLibelle: ROLES[u.role]?.libelle || u.role, roleIcone: ROLES[u.role]?.icone || '👤' };
}

/** Utilisateur courant d'après le cookie ; par défaut le premier profil RH. */
function utilisateurCourant(db, cookies) {
  const id = Number(cookies[COOKIE_UTILISATEUR]);
  return (id && trouverUtilisateur(db, id)) || listerUtilisateurs(db, { role: 'RH' })[0] || listerUtilisateurs(db)[0] || null;
}

function creerUtilisateur(db, { nom, email, role, pays_code = 'FR', fuseau = 'Europe/Paris', langue = 'fr' }) {
  const r = db.prepare(`INSERT INTO utilisateurs (nom, email, role, pays_code, fuseau, langue)
    VALUES (?, ?, ?, ?, ?, ?)`).run(nom, email, role, pays_code, fuseau, langue);
  return Number(r.lastInsertRowid);
}

function majPreferences(db, id, { fuseau, langue }) {
  const u = trouverUtilisateur(db, id);
  if (!u) throw new ErreurIntrouvable('Profil introuvable.');
  const erreurs = {};
  if (!fuseau || !fuseauValide(fuseau)) erreurs.fuseau = 'Choisissez un fuseau horaire valide.';
  if (!LANGUES[langue]) erreurs.langue = 'Choisissez une langue de la liste.';
  if (Object.keys(erreurs).length) throw new ErreurValidation(erreurs, { fuseau, langue });
  db.prepare('UPDATE utilisateurs SET fuseau = ?, langue = ? WHERE id = ?').run(fuseau, langue, u.id);
}

/** Vérifie qu'un utilisateur a l'un des rôles. */
function aRole(utilisateur, roles) {
  return !!utilisateur && roles.includes(utilisateur.role);
}

function libellesRoles(roles) {
  return roles.map((r) => ROLES[r]?.libelle || r).join(', ');
}

module.exports = {
  COOKIE_UTILISATEUR, listerUtilisateurs, trouverUtilisateur, utilisateurCourant,
  creerUtilisateur, majPreferences, aRole, libellesRoles,
};
