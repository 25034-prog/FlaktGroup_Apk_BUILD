'use strict';
/**
 * Point d'entrée : `npm start` (ou `node server.js`).
 * Variables : PORT (défaut 3000), FLAKT_DB (défaut data/flakt.db),
 *             FLAKT_DEMO=0 pour ne pas charger les données de démonstration.
 */
const http = require('node:http');
const path = require('node:path');
const { ouvrirBase } = require('./src/db/database');
const { remplir } = require('./src/db/seed');
const { creerApplication } = require('./src/app');

const PORT = Number(process.env.PORT || 3000);
const FICHIER = process.env.FLAKT_DB || path.join(__dirname, 'data', 'flakt.db');

const db = ouvrirBase(FICHIER);
if (process.env.FLAKT_DEMO !== '0' && remplir(db)) console.log('Données de démonstration chargées.');

http.createServer(creerApplication(db)).listen(PORT, () => {
  console.log(`FläktGroup – Parcours d’arrivée (Tâche 1) : http://localhost:${PORT}/tache1`);
});
