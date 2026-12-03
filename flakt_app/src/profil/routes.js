'use strict';
/** Routes du profil utilisateur (indépendantes de la Tâche 1). */
const { rediriger, flash, cookie, poserCookie } = require('../core/http');
const { ErreurValidation } = require('../domain/erreurs');
const utilisateurs = require('./utilisateurs');
const { vueProfil } = require('./views/profil');

function retourSur(v, defaut) {
  return typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : defaut;
}

function enregistrer(routeur) {
  const rendre = (ctx, extra = {}) => ctx.rendre({
    titre: 'Mon profil', actif: 'profil', status: extra.status || 200,
    filAriane: [{ href: '/tache1', libelle: 'Tableau de bord' }, { libelle: 'Mon profil' }],
    contenu: vueProfil({ utilisateur: ctx.utilisateur, utilisateurs: utilisateurs.listerUtilisateurs(ctx.db), retour: retourSur(ctx.query.retour, '/tache1'), ...extra }),
  });

  routeur.get('/profil', (ctx) => rendre(ctx));

  routeur.post('/profil/changer', (ctx) => {
    const u = utilisateurs.trouverUtilisateur(ctx.db, ctx.corps.utilisateur_id);
    if (!u) {
      flash(ctx.res, 'erreur', 'Profil inconnu : choisissez un profil dans la liste.');
      return rediriger(ctx.res, '/profil');
    }
    poserCookie(ctx.res, cookie(utilisateurs.COOKIE_UTILISATEUR, String(u.id)));
    flash(ctx.res, 'succes', `Vous utilisez maintenant le profil ${u.nom} (${u.roleLibelle}).`);
    return rediriger(ctx.res, retourSur(ctx.corps.retour, '/tache1'));
  });

  routeur.post('/profil/preferences', (ctx) => {
    try {
      utilisateurs.majPreferences(ctx.db, ctx.utilisateur.id, ctx.corps);
      flash(ctx.res, 'succes', 'Préférences enregistrées.');
      return rediriger(ctx.res, '/profil');
    } catch (e) {
      if (e instanceof ErreurValidation) return rendre(ctx, { erreurs: e.erreurs, valeurs: e.valeurs, status: 400 });
      throw e;
    }
  });
}

module.exports = { enregistrer };
