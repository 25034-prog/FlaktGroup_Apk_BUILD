'use strict';
/**
 * Routes HTTP de la Tâche 1. Couche fine : lit la requête, appelle les
 * services métier (src/domain), rend une vue, puis redirige (POST → 303 → GET).
 */
const { rediriger, flash } = require('../core/http');
const { ErreurMetier, ErreurValidation, ErreurIntrouvable } = require('../domain/erreurs');
const dossiers = require('../domain/dossiers.service');
const materiel = require('../domain/materiel.service');
const investissements = require('../domain/investissements.service');
const relances = require('../domain/relances.service');
const horloge = require('../domain/horloge');
const { aujourdhui } = require('../domain/joursOuvres');
const { TRANSITIONS } = require('../domain/statuts');
const { listerUtilisateurs, aRole, libellesRoles } = require('../profil/utilisateurs');
const { vueTableau } = require('./views/tableau');
const { vueFormulaireDossier, LIBELLES } = require('./views/formulaireDossier');
const { vueDetail } = require('./views/detail');
const { vueInvestissements } = require('./views/investissements');
const { vueAide } = require('./views/aide');

const BASE = '/tache1';

function idNumerique(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new ErreurIntrouvable('Adresse invalide : identifiant de dossier incorrect.');
  return n;
}

/** URL de retour sûre (chemin interne uniquement). */
function retourSur(v, defaut) {
  return typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : defaut;
}

/**
 * Exécute une action métier puis redirige avec un message.
 * Les erreurs métier/validation deviennent un message d'erreur lisible.
 */
function agir(ctx, urlRetour, fn) {
  try {
    const resultat = fn();
    flash(ctx.res, 'succes', typeof resultat === 'string' ? resultat : 'Action effectuée.');
  } catch (e) {
    if (!(e instanceof ErreurMetier) || e instanceof ErreurIntrouvable) throw e;
    const details = e instanceof ErreurValidation ? Object.values(e.erreurs).join(' ') : '';
    flash(ctx.res, 'erreur', details ? `${e.message} ${details}` : e.message);
  }
  rediriger(ctx.res, urlRetour);
}

function droitCreation(utilisateur) {
  return aRole(utilisateur, dossiers.ROLES_CREATION)
    ? { autorise: true, raison: '' }
    : { autorise: false, raison: `Création réservée aux profils : ${libellesRoles(dossiers.ROLES_CREATION)}. Changez de profil via « Mon profil ».` };
}

function enregistrer(routeur) {
  // Tableau de bord ---------------------------------------------------------
  routeur.get(BASE, (ctx) => {
    const filtres = { q: ctx.query.q || '', statut: ctx.query.statut || '', pays: ctx.query.pays || '', alerte: ctx.query.alerte === '1' };
    const tous = dossiers.listerDossiers(ctx.db, {});
    const idsVisibles = new Set(dossiers.listerDossiers(ctx.db, filtres).map((d) => d.id));
    const nbAlertes = tous.filter((d) => ['RETARD', 'RISQUE'].includes(d.delais.indicateur.code)).length;
    ctx.rendre({
      titre: 'Tableau de bord', actif: 'tableau',
      contenu: vueTableau({ tous, idsVisibles, compteurs: dossiers.compterParStatut(ctx.db), nbAlertes, filtres, droitCreation: droitCreation(ctx.utilisateur) }),
    });
  });

  routeur.get(`${BASE}/aide`, (ctx) => ctx.rendre({ titre: 'Aide', actif: 'aide', contenu: vueAide(), filAriane: [{ href: BASE, libelle: 'Tableau de bord' }, { libelle: 'Aide' }] }));

  routeur.get(`${BASE}/dossiers`, (ctx) => rediriger(ctx.res, BASE));

  // Création ----------------------------------------------------------------
  const rendreFormulaireCreation = (ctx, { valeurs = {}, erreurs = {}, status = 200 } = {}) => ctx.rendre({
    status, titre: 'Nouvelle demande', actif: 'nouveau',
    filAriane: [{ href: BASE, libelle: 'Tableau de bord' }, { libelle: 'Nouvelle demande' }],
    contenu: vueFormulaireDossier({ mode: 'creation', valeurs, erreurs, managers: listerUtilisateurs(ctx.db, { role: 'MANAGER' }), jourMin: aujourdhui('Europe/Paris', horloge.maintenant()) }),
  });

  routeur.get(`${BASE}/dossiers/nouveau`, (ctx) => {
    const droit = droitCreation(ctx.utilisateur);
    if (!droit.autorise) {
      flash(ctx.res, 'avertissement', droit.raison);
      return rediriger(ctx.res, `/profil?retour=${encodeURIComponent(`${BASE}/dossiers/nouveau`)}`);
    }
    return rendreFormulaireCreation(ctx);
  });

  routeur.post(`${BASE}/dossiers`, (ctx) => {
    try {
      const { id, reference } = dossiers.creerDossier(ctx.db, ctx.corps, ctx.utilisateur);
      flash(ctx.res, 'succes', `Demande ${reference} créée et transmise au service informatique.`);
      return rediriger(ctx.res, `${BASE}/dossiers/${id}`);
    } catch (e) {
      if (e instanceof ErreurValidation) return rendreFormulaireCreation(ctx, { valeurs: e.valeurs, erreurs: e.erreurs, status: 400 });
      if (e instanceof ErreurMetier && e.status === 403) {
        flash(ctx.res, 'erreur', e.message);
        return rediriger(ctx.res, BASE);
      }
      throw e;
    }
  });

  // Détail ------------------------------------------------------------------
  routeur.get(`${BASE}/dossiers/:id`, (ctx) => {
    const donnees = dossiers.lireDossierComplet(ctx.db, idNumerique(ctx.params.id), ctx.utilisateur);
    const d = donnees.dossier;
    ctx.rendre({
      titre: `${d.reference} – ${d.prenom} ${d.nom}`, actif: 'tableau',
      filAriane: [{ href: BASE, libelle: 'Tableau de bord' }, { libelle: `${d.reference} · ${d.prenom} ${d.nom}` }],
      contenu: vueDetail(donnees, ctx.utilisateur),
    });
  });

  // Modification ------------------------------------------------------------
  const rendreFormulaireModif = (ctx, d, { valeurs, erreurs = {}, status = 200 }) => ctx.rendre({
    status, titre: `Modifier ${d.reference}`, actif: 'tableau',
    filAriane: [{ href: BASE, libelle: 'Tableau de bord' }, { href: `${BASE}/dossiers/${d.id}`, libelle: d.reference }, { libelle: 'Modifier' }],
    contenu: vueFormulaireDossier({ mode: 'modification', dossier: d, valeurs, erreurs, managers: listerUtilisateurs(ctx.db, { role: 'MANAGER' }) }),
  });

  routeur.get(`${BASE}/dossiers/:id/modifier`, (ctx) => {
    const { dossier: d, droits } = dossiers.lireDossierComplet(ctx.db, idNumerique(ctx.params.id), ctx.utilisateur);
    if (!droits.modifier.autorise) {
      flash(ctx.res, 'erreur', `Modification impossible : ${droits.modifier.raison}`);
      return rediriger(ctx.res, `${BASE}/dossiers/${d.id}`);
    }
    return rendreFormulaireModif(ctx, d, { valeurs: d });
  });

  routeur.post(`${BASE}/dossiers/:id/modifier`, (ctx) => {
    const id = idNumerique(ctx.params.id);
    try {
      flash(ctx.res, 'succes', dossiers.modifierDossier(ctx.db, id, ctx.corps, ctx.utilisateur));
      return rediriger(ctx.res, `${BASE}/dossiers/${id}`);
    } catch (e) {
      if (e instanceof ErreurValidation) {
        const { dossier: d } = dossiers.lireDossierComplet(ctx.db, id, ctx.utilisateur);
        return rendreFormulaireModif(ctx, d, { valeurs: e.valeurs, erreurs: e.erreurs, status: 400 });
      }
      if (e instanceof ErreurMetier && !(e instanceof ErreurIntrouvable)) {
        flash(ctx.res, 'erreur', e.message);
        return rediriger(ctx.res, `${BASE}/dossiers/${id}`);
      }
      throw e;
    }
  });

  // Transitions du cycle de vie -------------------------------------------
  routeur.post(`${BASE}/dossiers/:id/transitions/:action`, (ctx) => {
    const id = idNumerique(ctx.params.id);
    if (!TRANSITIONS[ctx.params.action]) throw new ErreurIntrouvable('Action inconnue.');
    agir(ctx, `${BASE}/dossiers/${id}#actions`, () => dossiers.executerTransition(ctx.db, id, ctx.params.action, ctx.corps, ctx.utilisateur));
  });

  // Matériel ----------------------------------------------------------------
  routeur.post(`${BASE}/dossiers/:id/materiel`, (ctx) => {
    const id = idNumerique(ctx.params.id);
    agir(ctx, `${BASE}/dossiers/${id}#materiel`, () => materiel.ajouterLigne(ctx.db, id, ctx.corps, ctx.utilisateur));
  });
  routeur.post(`${BASE}/dossiers/:id/materiel/:ligneId`, (ctx) => {
    const id = idNumerique(ctx.params.id);
    agir(ctx, `${BASE}/dossiers/${id}#materiel`, () => materiel.majStatutLigne(ctx.db, id, idNumerique(ctx.params.ligneId), ctx.corps, ctx.utilisateur));
  });
  routeur.post(`${BASE}/dossiers/:id/materiel/:ligneId/supprimer`, (ctx) => {
    const id = idNumerique(ctx.params.id);
    agir(ctx, `${BASE}/dossiers/${id}#materiel`, () => materiel.supprimerLigne(ctx.db, id, idNumerique(ctx.params.ligneId), ctx.utilisateur));
  });

  // Investissements ---------------------------------------------------------
  routeur.post(`${BASE}/dossiers/:id/investissements`, (ctx) => {
    const id = idNumerique(ctx.params.id);
    agir(ctx, `${BASE}/dossiers/${id}#investissements`, () => {
      const { reference } = investissements.creerDemandeInvestissement(ctx.db, id, ctx.corps, ctx.utilisateur);
      return `Demande ${reference} soumise. Le dossier est en pause jusqu’à la décision.`;
    });
  });

  routeur.get(`${BASE}/investissements`, (ctx) => {
    const statut = ctx.query.statut || '';
    ctx.rendre({
      titre: 'Investissements', actif: 'investissements',
      filAriane: [{ href: BASE, libelle: 'Tableau de bord' }, { libelle: 'Investissements' }],
      contenu: vueInvestissements({
        investissements: investissements.listerInvestissements(ctx.db, { statut }),
        statut,
        droitDecision: aRole(ctx.utilisateur, investissements.ROLES_DECISION)
          ? { autorise: true, raison: '' }
          : { autorise: false, raison: `Décision réservée aux profils : ${libellesRoles(investissements.ROLES_DECISION)}.` },
      }),
    });
  });

  routeur.post(`${BASE}/investissements/:invId/decision`, (ctx) => {
    const retour = retourSur(ctx.corps.retour, `${BASE}/investissements`);
    agir(ctx, retour, () => investissements.deciderInvestissement(ctx.db, idNumerique(ctx.params.invId), ctx.corps, ctx.utilisateur));
  });

  // Relances ----------------------------------------------------------------
  routeur.post(`${BASE}/dossiers/:id/relances`, (ctx) => {
    const id = idNumerique(ctx.params.id);
    agir(ctx, `${BASE}/dossiers/${id}#relances`, () => relances.creerRelance(ctx.db, id, ctx.corps, ctx.utilisateur));
  });
}

module.exports = { enregistrer, retourSur, LIBELLES };
