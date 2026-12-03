'use strict';
/**
 * Gabarits HTML sûrs : html`...` échappe automatiquement toute valeur
 * interpolée (protection XSS), sauf si elle est déjà marquée sûre (`brut()`
 * ou résultat d'un autre html``). Les tableaux sont concaténés.
 */
class HtmlSur {
  constructor(valeur) { this.valeur = valeur; }
  toString() { return this.valeur; }
}

const ECHAPPEMENTS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function esc(v) {
  return String(v).replace(/[&<>"']/g, (c) => ECHAPPEMENTS[c]);
}

function rendre(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof HtmlSur) return v.valeur;
  if (Array.isArray(v)) return v.map(rendre).join('');
  return esc(v);
}

function html(chaines, ...valeurs) {
  let out = chaines[0];
  valeurs.forEach((v, i) => { out += rendre(v) + chaines[i + 1]; });
  return new HtmlSur(out);
}

/** Marque une chaîne comme sûre (à n'utiliser qu'avec du contenu maîtrisé). */
function brut(s) {
  return new HtmlSur(String(s));
}

/** Attributs booléens / conditionnels : attr('selected', cond). */
function attr(nom, cond) {
  return cond ? brut(` ${nom}`) : '';
}

module.exports = { html, brut, esc, attr, HtmlSur };
