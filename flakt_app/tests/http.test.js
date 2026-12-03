'use strict';
/**
 * Tests HTTP de bout en bout : aucun lien cassé (crawl de toutes les pages
 * et de tous les formulaires), parcours complet via les vraies routes.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { ouvrirBase } = require('../src/db/database');
const { remplir } = require('../src/db/seed');
const { creerApplication } = require('../src/app');
const jo = require('../src/domain/joursOuvres');

let serveur;
let base;

test.before(async () => {
  const db = ouvrirBase(':memory:');
  remplir(db);
  serveur = http.createServer(creerApplication(db, { journal: { error: (e) => { throw e; } } }));
  await new Promise((r) => serveur.listen(0, r));
  base = `http://127.0.0.1:${serveur.address().port}`;
});
test.after(() => serveur.close());

/** Petit client avec cookies. */
function client() {
  const jar = {};
  return async function requete(chemin, { methode = 'GET', corps } = {}) {
    const res = await fetch(base + chemin, {
      method: methode,
      redirect: 'manual',
      headers: {
        cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '),
        ...(corps ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
      },
      body: corps ? new URLSearchParams(corps).toString() : undefined,
    });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const i = kv.indexOf('=');
      jar[kv.slice(0, i)] = kv.slice(i + 1);
    }
    return { status: res.status, location: res.headers.get('location'), texte: await res.text() };
  };
}

async function suivre(req, chemin, options) {
  let r = await req(chemin, options);
  while (r.status === 303 || r.status === 302) r = await req(r.location);
  return r;
}

function liens(page) {
  const out = new Set();
  for (const m of page.matchAll(/(?:href|action|src)="(\/[^"#]*)/g)) out.add(m[1].replace(/&amp;/g, '&'));
  return [...out];
}

test('aucun lien ni action de formulaire ne mène à une 404', async () => {
  for (const profil of ['1', '2', '4']) { // RH, IT, Manager
    const req = client();
    await req('/profil/changer', { methode: 'POST', corps: { utilisateur_id: profil } });
    const vus = new Set();
    const aVisiter = ['/'];
    const actions = new Set();
    while (aVisiter.length) {
      const chemin = aVisiter.shift();
      if (vus.has(chemin)) continue;
      vus.add(chemin);
      const r = await suivre(req, chemin);
      assert.equal(r.status, 200, `GET ${chemin} (profil ${profil}) → ${r.status}`);
      if (!/text\/html|<!DOCTYPE/.test(r.texte.slice(0, 20))) continue;
      const postes = new Set([...r.texte.matchAll(/<form[^>]*method="post"[^>]*action="([^"]+)"/g)].map((m) => m[1]));
      for (const l of liens(r.texte)) {
        if (postes.has(l)) actions.add(l);
        else if (!vus.has(l) && !l.startsWith('/api/')) aVisiter.push(l);
      }
    }
    assert.ok(vus.size > 15, `pages visitées : ${vus.size}`);
    // Chaque action de formulaire correspond à une route POST existante (jamais 404/405).
    for (const a of actions) {
      const r = await req(a, { methode: 'POST', corps: {} });
      assert.notEqual(r.status, 404, `POST ${a}`);
      assert.notEqual(r.status, 405, `POST ${a}`);
    }
  }
});

test('404 et 405 sont des pages utiles avec liens de retour', async () => {
  const req = client();
  const r = await req('/nimporte-quoi');
  assert.equal(r.status, 404);
  assert.match(r.texte, /Page introuvable/);
  assert.match(r.texte, /href="\/tache1"/);
  const r2 = await req('/tache1/dossiers/1/transitions/ACTIVER');
  assert.equal(r2.status, 405);
  const r3 = await req('/tache1/dossiers/999');
  assert.equal(r3.status, 404);
  const r4 = await req('/tache1/dossiers/abc');
  assert.equal(r4.status, 404);
});

test('parcours complet via HTTP : création RH → IT → compte', async () => {
  const rh = client();
  const it = client();
  await rh('/profil/changer', { methode: 'POST', corps: { utilisateur_id: '1' } });
  await it('/profil/changer', { methode: 'POST', corps: { utilisateur_id: '2' } });
  const arrivee = jo.ajouterJoursOuvres(jo.aujourdhui('Europe/Paris'), 1);

  // Formulaire invalide → 400 avec résumé d'erreurs et valeurs conservées
  const invalide = await rh('/tache1/dossiers', { methode: 'POST', corps: { prenom: 'Zoé', pays_code: 'SE' } });
  assert.equal(invalide.status, 400);
  assert.match(invalide.texte, /erreur\(s\) à corriger/);
  assert.match(invalide.texte, /value="Zoé"/);

  const creation = await rh('/tache1/dossiers', {
    methode: 'POST',
    corps: new URLSearchParams([['prenom', 'Zoé'], ['nom', 'Testeur'], ['poste', 'QA'], ['departement', 'Digital'], ['site', 'Stockholm'], ['pays_code', 'SE'], ['date_arrivee', arrivee], ['priorite', 'NORMALE'], ['kit', 'PC_PORTABLE'], ['kit', 'BADGE']]),
  });
  assert.equal(creation.status, 303);
  const url = creation.location;
  let page = (await rh(url)).texte;
  assert.match(page, /Demande ONB-\d{4}-\d{4} créée/);
  assert.match(page, /Europe\/Stockholm/);
  assert.match(page, /Suédois/);
  // RH : l'action IT est visible mais désactivée avec une raison
  assert.match(page, /aria-disabled="true"[^>]*data-raison="Réservé aux profils : Service informatique/);

  // Un POST direct non autorisé est refusé avec un message clair
  await rh(`${url}/transitions/DEMARRER_VERIF`, { methode: 'POST', corps: {} });
  page = (await rh(url)).texte;
  assert.match(page, /Action impossible/);

  await it(`${url}/transitions/DEMARRER_VERIF`, { methode: 'POST', corps: {} });
  page = (await it(url)).texte;
  assert.match(page, /Vérification du matériel/);
  const idsLignes = [...page.matchAll(/materiel\/(\d+)"/g)].map((m) => m[1]);
  assert.equal(idsLignes.length, 2);
  for (const l of idsLignes) await it(`${url}/materiel/${l}`, { methode: 'POST', corps: { statut: 'DISPONIBLE', commentaire: '' } });
  page = (await it(url)).texte;
  assert.match(page, /Matériel prêt/);

  await it(`${url}/transitions/CREER_COMPTE`, { methode: 'POST', corps: { identifiant: 'zoe.testeur', email: 'zoe.testeur@flaktgroup.com' } });
  page = (await it(url)).texte;
  assert.match(page, /Compte créé/);
  assert.match(page, /zoe\.testeur@flaktgroup\.com/);

  const api = JSON.parse((await it(`/api/dossiers/${url.split('/').pop()}`)).texte);
  assert.equal(api.statut, 'COMPTE_CREE');
  assert.equal(api.localisation.langue, 'sv');
  assert.ok(api.historique.length >= 5);
});

test('API : décision d’investissement (point d’entrée Tâche 2)', async () => {
  const req = client();
  const invs = JSON.parse((await req('/api/investissements?statut=SOUMISE')).texte);
  assert.ok(invs.length >= 1);
  const refus = await fetch(`${base}/api/investissements/${invs[0].id}/decision`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-utilisateur-id': '2' }, body: JSON.stringify({ decision: 'APPROUVEE' }),
  });
  assert.equal(refus.status, 403);
  const ok = await fetch(`${base}/api/investissements/${invs[0].id}/decision`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-utilisateur-id': '4' }, body: JSON.stringify({ decision: 'APPROUVEE', ref_suivi_externe: 'PO-123' }),
  });
  assert.equal(ok.status, 200);
});
