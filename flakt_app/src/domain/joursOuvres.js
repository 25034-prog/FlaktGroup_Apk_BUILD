'use strict';
/**
 * Calcul des délais en jours ouvrés (lundi → vendredi).
 * Volontairement simple : pas de calendrier de jours fériés.
 * Toutes les fonctions manipulent des dates « calendaires » AAAA-MM-JJ.
 */

const MS_JOUR = 86400000;

function versDate(jour) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(jour))) throw new Error(`Date invalide : ${jour}`);
  const [a, m, j] = jour.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  if (d.getUTCMonth() !== m - 1 || d.getUTCDate() !== j) throw new Error(`Date invalide : ${jour}`);
  return d;
}

function versJour(date) {
  return date.toISOString().slice(0, 10);
}

function estDateValide(jour) {
  try { versDate(jour); return true; } catch { return false; }
}

function estJourOuvre(jour) {
  const js = versDate(jour).getUTCDay(); // 0 = dimanche, 6 = samedi
  return js !== 0 && js !== 6;
}

/** Date du jour (AAAA-MM-JJ) dans un fuseau donné. `maintenant` injectable pour les tests. */
function aujourdhui(fuseau = 'Europe/Paris', maintenant = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(maintenant).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

/** Ajoute n jours ouvrés (n peut être négatif). Partant d'un week-end, on compte depuis le jour ouvré suivant. */
function ajouterJoursOuvres(jour, n) {
  let d = versDate(jour);
  const pas = n >= 0 ? 1 : -1;
  let reste = Math.abs(n);
  while (reste > 0) {
    d = new Date(d.getTime() + pas * MS_JOUR);
    if (estJourOuvre(versJour(d))) reste -= 1;
  }
  return versJour(d);
}

/**
 * Nombre de jours ouvrés entre deux dates : jours ouvrés de ]debut ; fin].
 * Négatif si fin < debut. joursOuvresEntre(lundi, mardi) = 1 ; (vendredi, lundi) = 1.
 */
function joursOuvresEntre(debut, fin) {
  const a = versDate(debut);
  const b = versDate(fin);
  if (a.getTime() === b.getTime()) return 0;
  const signe = b > a ? 1 : -1;
  const [min, max] = signe > 0 ? [a, b] : [b, a];
  // Calcul en O(1) : semaines pleines + reliquat.
  const totalJours = Math.round((max - min) / MS_JOUR);
  const semaines = Math.floor(totalJours / 7);
  let ouvres = semaines * 5;
  let jsCourant = min.getUTCDay();
  for (let i = 0; i < totalJours % 7; i += 1) {
    jsCourant = (jsCourant + 1) % 7;
    if (jsCourant !== 0 && jsCourant !== 6) ouvres += 1;
  }
  return signe * ouvres;
}

module.exports = { versDate, versJour, estDateValide, estJourOuvre, aujourdhui, ajouterJoursOuvres, joursOuvresEntre };
