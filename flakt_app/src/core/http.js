'use strict';
/** Utilitaires HTTP : cookies, corps de requête, réponses, messages flash. */
const { StringDecoder } = require('node:string_decoder');

const TAILLE_MAX_CORPS = 1024 * 1024;

function lireCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) {
      try { out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } catch { /* cookie illisible ignoré */ }
    }
  });
  return out;
}

function cookie(nom, valeur, { maxAge = 60 * 60 * 24 * 30, httpOnly = true } = {}) {
  return `${nom}=${encodeURIComponent(valeur)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${httpOnly ? '; HttpOnly' : ''}`;
}

/** Ajoute plusieurs clés identiques (cases à cocher) sous forme de tableau. */
function versObjet(params) {
  const out = {};
  for (const [k, v] of params) {
    const cle = k.endsWith('[]') ? k.slice(0, -2) : k;
    if (k.endsWith('[]') || cle in out) out[cle] = [].concat(out[cle] ?? [], v);
    else out[cle] = v;
  }
  return out;
}

function lireCorps(req) {
  return new Promise((resolve, reject) => {
    if (req.method !== 'POST') return resolve({});
    const dec = new StringDecoder('utf8');
    let brut = '';
    req.on('data', (c) => {
      brut += dec.write(c);
      if (brut.length > TAILLE_MAX_CORPS) { reject(Object.assign(new Error('Requête trop volumineuse'), { status: 413 })); req.destroy(); }
    });
    req.on('end', () => {
      brut += dec.end();
      const type = req.headers['content-type'] || '';
      try {
        if (type.includes('application/json')) resolve(brut ? JSON.parse(brut) : {});
        else resolve(versObjet(new URLSearchParams(brut)));
      } catch {
        reject(Object.assign(new Error('Corps de requête invalide'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const ENTETES_SECURITE = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'",
};

function envoyer(res, status, corps, type = 'text/html; charset=utf-8', entetes = {}) {
  const cookies = res.cookiesEnAttente || [];
  res.writeHead(status, { 'Content-Type': type, ...ENTETES_SECURITE, ...(cookies.length ? { 'Set-Cookie': cookies } : {}), ...entetes });
  res.end(String(corps));
}

function rediriger(res, url) {
  envoyer(res, 303, '', 'text/plain; charset=utf-8', { Location: url });
}

function json(res, status, donnees) {
  envoyer(res, status, JSON.stringify(donnees, null, 2), 'application/json; charset=utf-8');
}

function poserCookie(res, valeur) {
  (res.cookiesEnAttente ||= []).push(valeur);
}

// Messages flash (affichés une fois après redirection) ------------------------
const COOKIE_FLASH = 'flakt_flash';

function flash(res, type, message) {
  poserCookie(res, cookie(COOKIE_FLASH, Buffer.from(JSON.stringify({ type, message })).toString('base64url'), { maxAge: 60 }));
}

function lireFlash(cookies, res) {
  if (!cookies[COOKIE_FLASH]) return null;
  poserCookie(res, cookie(COOKIE_FLASH, '', { maxAge: 0 }));
  try { return JSON.parse(Buffer.from(cookies[COOKIE_FLASH], 'base64url').toString('utf8')); } catch { return null; }
}

module.exports = { lireCookies, cookie, lireCorps, envoyer, rediriger, json, poserCookie, flash, lireFlash };
