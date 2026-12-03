'use strict';
/**
 * Assemblage de l'application : routeur, fichiers statiques, contexte de
 * requête, gestion centralisée des erreurs (aucune impasse : 404/405/500
 * stylées avec liens de retour).
 */
const fs = require('node:fs');
const path = require('node:path');
const { Routeur } = require('./core/router');
const http = require('./core/http');
const { page } = require('./core/composants');
const { vueErreur } = require('./core/erreurs.vues');
const { ErreurMetier } = require('./domain/erreurs');
const { utilisateurCourant } = require('./profil/utilisateurs');

const DOSSIER_PUBLIC = path.join(__dirname, '..', 'public');
const TYPES_MIME = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

function servirStatique(res, chemin) {
  const relatif = path.normalize(decodeURIComponent(chemin.slice('/static/'.length)));
  const complet = path.join(DOSSIER_PUBLIC, relatif);
  if (!complet.startsWith(DOSSIER_PUBLIC + path.sep)) return false;
  let contenu;
  try { contenu = fs.readFileSync(complet); } catch { return false; }
  res.writeHead(200, { 'Content-Type': TYPES_MIME[path.extname(complet)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  res.end(contenu);
  return true;
}

function creerApplication(db, { journal = console } = {}) {
  const routeur = new Routeur();
  routeur.get('/', (ctx) => http.rediriger(ctx.res, '/tache1'));
  routeur.get('/favicon.ico', (ctx) => http.rediriger(ctx.res, '/static/favicon.svg'));
  require('./tache1/routes').enregistrer(routeur);
  require('./profil/routes').enregistrer(routeur);
  require('./api/routes').enregistrer(routeur);

  return async function gestionnaire(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const chemin = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    const cookies = http.lireCookies(req);
    const ctx = { req, res, db, query: Object.fromEntries(url.searchParams), cookies, params: {}, corps: {} };
    ctx.utilisateur = utilisateurCourant(db, cookies);
    ctx.rendre = ({ titre, contenu, actif, filAriane, status = 200 }) => {
      const flash = http.lireFlash(cookies, res);
      http.envoyer(res, status, page({ titre, contenu, actif, filAriane, utilisateur: ctx.utilisateur, flash }));
    };
    const erreur = (status, titre, message) => (chemin.startsWith('/api/')
      ? http.json(res, status, { erreur: message })
      : ctx.rendre({ status, titre, contenu: vueErreur({ status, titre, message }) }));

    try {
      if ((req.method === 'GET' || req.method === 'HEAD') && chemin.startsWith('/static/')) {
        if (servirStatique(res, chemin)) return;
        return erreur(404, 'Fichier introuvable', 'Ce fichier statique n’existe pas.');
      }
      const r = routeur.trouver(req.method, chemin);
      if (!r) return erreur(404, 'Page introuvable', `L’adresse « ${chemin} » ne correspond à aucune page. Utilisez le menu ou revenez au tableau de bord.`);
      if (r.methodeInterdite) return erreur(405, 'Action non disponible ici', `Cette adresse n’accepte que : ${r.permises.join(', ')}. Revenez à la page précédente et utilisez le bouton prévu.`);
      ctx.params = r.params;
      ctx.corps = await http.lireCorps(req);
      await r.gestionnaire(ctx);
    } catch (e) {
      if (res.headersSent) return;
      if (e instanceof ErreurMetier) return erreur(e.status, e.status === 404 ? 'Introuvable' : 'Action impossible', e.message);
      if (e.status === 400 || e.status === 413) return erreur(e.status, 'Requête invalide', e.message);
      journal.error(e);
      return erreur(500, 'Erreur inattendue', 'Une erreur technique est survenue. Réessayez ; si le problème persiste, contactez l’équipe.');
    }
  };
}

module.exports = { creerApplication };
