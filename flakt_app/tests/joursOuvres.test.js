'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const jo = require('../src/domain/joursOuvres');

// Référence : jeudi 3 décembre 2026
test('estJourOuvre : lundi–vendredi uniquement', () => {
  assert.equal(jo.estJourOuvre('2026-12-03'), true);  // jeudi
  assert.equal(jo.estJourOuvre('2026-12-05'), false); // samedi
  assert.equal(jo.estJourOuvre('2026-12-06'), false); // dimanche
  assert.equal(jo.estJourOuvre('2026-12-07'), true);  // lundi
});

test('ajouterJoursOuvres saute les week-ends', () => {
  assert.equal(jo.ajouterJoursOuvres('2026-12-03', 1), '2026-12-04');
  assert.equal(jo.ajouterJoursOuvres('2026-12-03', 2), '2026-12-07');
  assert.equal(jo.ajouterJoursOuvres('2026-12-04', 1), '2026-12-07');
  assert.equal(jo.ajouterJoursOuvres('2026-12-05', 1), '2026-12-07'); // depuis un samedi
  assert.equal(jo.ajouterJoursOuvres('2026-12-07', -1), '2026-12-04');
  assert.equal(jo.ajouterJoursOuvres('2026-12-03', 0), '2026-12-03');
  assert.equal(jo.ajouterJoursOuvres('2026-12-03', 10), '2026-12-17');
});

test('joursOuvresEntre : ]début ; fin], signé', () => {
  assert.equal(jo.joursOuvresEntre('2026-12-03', '2026-12-03'), 0);
  assert.equal(jo.joursOuvresEntre('2026-12-04', '2026-12-07'), 1); // ven → lun
  assert.equal(jo.joursOuvresEntre('2026-12-07', '2026-12-04'), -1);
  assert.equal(jo.joursOuvresEntre('2026-12-05', '2026-12-06'), 0); // week-end
  assert.equal(jo.joursOuvresEntre('2026-12-01', '2026-12-31'), 22);
  assert.equal(jo.joursOuvresEntre('2026-11-30', '2027-01-04'), 25);
});

test('cohérence : joursOuvresEntre(d, ajouterJoursOuvres(d, n)) = n', () => {
  for (let jour = 1; jour <= 28; jour += 1) {
    const d = `2026-02-${String(jour).padStart(2, '0')}`;
    if (!jo.estJourOuvre(d)) continue;
    for (const n of [0, 1, 3, 5, 9, 23, -4, -12]) assert.equal(jo.joursOuvresEntre(d, jo.ajouterJoursOuvres(d, n)), n, `${d} ${n}`);
  }
});

test('aujourdhui dépend du fuseau', () => {
  const instant = new Date('2026-12-03T22:30:00Z');
  assert.equal(jo.aujourdhui('Europe/Paris', instant), '2026-12-03');
  assert.equal(jo.aujourdhui('Asia/Kolkata', instant), '2026-12-04');
});

test('dates invalides rejetées', () => {
  assert.equal(jo.estDateValide('2026-02-30'), false);
  assert.equal(jo.estDateValide('03/12/2026'), false);
  assert.throws(() => jo.ajouterJoursOuvres('n/a', 1));
});
