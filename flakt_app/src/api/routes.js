'use strict';
/**
 * API JSON — point de liaison avec la Tâche 2 et le reste de l'application.
 * Acteur : en-tête `X-Utilisateur-Id` (sinon le profil du cookie).
 */
const { json } = require('../core/http');
const { ErreurMetier } = require('../domain/erreurs');
const dossiers = require('../domain/dossiers.service');
const investissements = require('../domain/investissements.service');
const { STATUTS, TRANSITIONS, STATUTS_LIGNE, STATUTS_INVESTISSEMENT } = require('../domain/statuts');
const { PAYS, LANGUES, ROLES } = require('../domain/referentiels');
const { trouverUtilisateur } = require('../profil/utilisateurs');
const { VERSION_SCHEMA } = require('../db/database');

function acteur(ctx) {
  const id = ctx.req.headers['x-utilisateur-id'];
  return id ? trouverUtilisateur(ctx.db, id) : ctx.utilisateur;
}

function protege(fn) {
  return (ctx) => {
    try {
      return fn(ctx);
    } catch (e) {
      if (e instanceof ErreurMetier) return json(ctx.res, e.status, { erreur: e.message, details: e.erreurs || null });
      throw e;
    }
  };
}

/** Projection d'un dossier pour l'API (sans champs internes). */
function exporter(d) {
  return {
    id: d.id, reference: d.reference, prenom: d.prenom, nom: d.nom, poste: d.poste, departement: d.departement, site: d.site,
    statut: d.statut, sousEtape: d.sous_etape, sousEtapeLibelle: d.sousEtapeLibelle, statutDepuis: d.statut_depuis,
    dateArrivee: d.date_arrivee, priorite: d.priorite, localisation: d.localisation, delais: d.delais,
    compte: d.compte_identifiant ? { identifiant: d.compte_identifiant, email: d.compte_email, creeLe: d.compte_cree_le, activeLe: d.active_le } : null,
    acteurs: { demandeur: d.demandeur_nom, manager: d.manager_nom, responsableIt: d.responsable_it_nom },
    lien: `/tache1/dossiers/${d.id}`,
  };
}

function enregistrer(routeur) {
  routeur.get('/api/sante', (ctx) => json(ctx.res, 200, { ok: true, schema: VERSION_SCHEMA, dossiers: ctx.db.prepare('SELECT COUNT(*) AS n FROM dossiers').get().n }));

  routeur.get('/api/referentiels', (ctx) => json(ctx.res, 200, { statuts: STATUTS, transitions: TRANSITIONS, statutsLigne: STATUTS_LIGNE, statutsInvestissement: STATUTS_INVESTISSEMENT, pays: PAYS, langues: LANGUES, roles: ROLES }));

  routeur.get('/api/dossiers', (ctx) => json(ctx.res, 200, dossiers.listerDossiers(ctx.db, {
    q: ctx.query.q, statut: ctx.query.statut, pays: ctx.query.pays, alerte: ctx.query.alerte === '1',
  }).map(exporter)));

  routeur.get('/api/dossiers/:id', protege((ctx) => {
    const c = dossiers.lireDossierComplet(ctx.db, Number(ctx.params.id), acteur(ctx));
    json(ctx.res, 200, {
      ...exporter(c.dossier), lignesMateriel: c.lignes, resumeMateriel: { ...c.resumeMateriel, bloquantes: c.resumeMateriel.bloquantes.map((l) => l.id), aCommander: c.resumeMateriel.aCommander.map((l) => l.id) },
      investissements: c.investissements, relances: c.relances, historique: c.historique,
      actions: c.actions.map(({ code, libelle, autorise, raison }) => ({ code, libelle, autorise, raison })),
    });
  }));

  routeur.get('/api/investissements', (ctx) => json(ctx.res, 200, investissements.listerInvestissements(ctx.db, { statut: ctx.query.statut })));

  routeur.post('/api/investissements/:id/decision', protege((ctx) => {
    const message = investissements.deciderInvestissement(ctx.db, Number(ctx.params.id), ctx.corps, acteur(ctx));
    json(ctx.res, 200, { ok: true, message });
  }));
}

module.exports = { enregistrer };
