'use strict';
/**
 * Horloge injectable : en production = heure système ; dans les tests et le
 * jeu de démonstration on peut « figer » le temps pour obtenir des délais
 * reproductibles.
 */
let instantFige = null;

function maintenant() {
  return instantFige ? new Date(instantFige) : new Date();
}
function maintenantIso() {
  return maintenant().toISOString();
}
function figer(date) {
  instantFige = new Date(date).getTime();
}
function liberer() {
  instantFige = null;
}

module.exports = { maintenant, maintenantIso, figer, liberer };
