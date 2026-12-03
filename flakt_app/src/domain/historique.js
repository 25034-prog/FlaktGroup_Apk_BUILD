'use strict';
/** Journal des événements d'un dossier (immuable : insertion uniquement). */
const horloge = require('./horloge');

function journaliser(db, { dossierId, acteurId = null, type, statutAvant = null, statutApres = null, sousEtape = null, message, details = null }) {
  db.prepare(`INSERT INTO historique (dossier_id, horodatage, acteur_id, type, statut_avant, statut_apres, sous_etape, message, details)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(dossierId, horloge.maintenantIso(), acteurId, type, statutAvant, statutApres, sousEtape, message,
      details ? JSON.stringify(details) : null);
}

function lireHistorique(db, dossierId) {
  return db.prepare(`SELECT h.*, u.nom AS acteur_nom, u.role AS acteur_role
      FROM historique h LEFT JOIN utilisateurs u ON u.id = h.acteur_id
     WHERE h.dossier_id = ? ORDER BY h.horodatage DESC, h.id DESC`).all(dossierId)
    .map((h) => ({ ...h, details: h.details ? JSON.parse(h.details) : null }));
}

module.exports = { journaliser, lireHistorique };
