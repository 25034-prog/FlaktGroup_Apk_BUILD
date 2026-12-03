-- =====================================================================
-- FläktGroup · Jour 1 → Dernier jour : base MySQL + données de démo
-- WAMP : ouvrir phpMyAdmin → onglet « Importer » → choisir ce fichier.
-- Hébergeur (alwaysdata…) : la base existe déjà avec un nom imposé ;
-- supprimer les 2 lignes CREATE DATABASE / USE ci-dessous avant d'importer.
-- =====================================================================
CREATE DATABASE IF NOT EXISTS flakt_lifecycle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE flakt_lifecycle;

SET NAMES utf8mb4;
DROP TABLE IF EXISTS acces;
DROP TABLE IF EXISTS historique;
DROP TABLE IF EXISTS dossiers;

CREATE TABLE dossiers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(100) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL,
  poste VARCHAR(150) NOT NULL,
  service VARCHAR(100) NOT NULL,
  manager_nom VARCHAR(150) NOT NULL,
  statut VARCHAR(40) NOT NULL DEFAULT 'DEMANDE_CREEE',
  date_arrivee DATE NOT NULL,
  date_depart DATE NULL,
  materiel TEXT NULL,
  commentaire TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_statut (statut)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE historique (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dossier_id INT NOT NULL,
  statut VARCHAR(40) NOT NULL,
  role VARCHAR(20) NOT NULL,
  commentaire TEXT NULL,
  `date` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dossier_id) REFERENCES dossiers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE acces (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dossier_id INT NOT NULL,
  type VARCHAR(20) NOT NULL,
  etat VARCHAR(20) NOT NULL DEFAULT 'ACTIF',
  identifiant VARCHAR(190) NULL,
  `date` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_dossier_type (dossier_id, type),
  FOREIGN KEY (dossier_id) REFERENCES dossiers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Données de démo : 10 dossiers, un par statut ----------
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (1, 'Martin', 'Léa', 'lea.martin@flaktgroup.example', 'Ingénieure HVAC', 'R&D', 'Claire Fontaine', 'DEMANDE_CREEE', '2026-10-22', NULL, '["PC portable", "Écran", "Badge"]', 'Prévoir un double écran pour la CAO.', '2026-10-01 09:00:00', '2026-10-01 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (1, 'DEMANDE_CREEE', 'RH', 'Prévoir un double écran pour la CAO.', '2026-10-01 09:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (2, 'Benali', 'Karim', 'karim.benali@flaktgroup.example', 'Technicien de maintenance', 'Production', 'Marc Lefèvre', 'VERIFICATION_IT', '2026-10-25', NULL, '["PC portable", "Téléphone", "Badge"]', NULL, '2026-10-04 09:00:00', '2026-10-05 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (2, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-04 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (2, 'VERIFICATION_IT', 'IT', NULL, '2026-10-05 11:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (3, 'Dubois', 'Sophie', 'sophie.dubois@flaktgroup.example', 'Cheffe de projet', 'R&D', 'Claire Fontaine', 'EN_PAUSE_INVESTISSEMENT', '2026-10-28', NULL, '["PC portable", "Écran", "Casque", "Badge"]', NULL, '2026-10-07 09:00:00', '2026-10-09 13:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (3, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-07 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (3, 'VERIFICATION_IT', 'IT', NULL, '2026-10-08 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (3, 'EN_PAUSE_INVESTISSEMENT', 'IT', 'Écran 34" et casque en rupture de stock, demande d''achat envoyée.', '2026-10-09 13:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (4, 'Diallo', 'Moussa', 'moussa.diallo@flaktgroup.example', 'Commercial grands comptes', 'Commercial', 'Nadia Haddad', 'MATERIEL_OK', '2026-10-31', NULL, '["PC portable", "Téléphone", "Badge"]', NULL, '2026-10-10 09:00:00', '2026-10-12 13:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (4, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-10 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (4, 'VERIFICATION_IT', 'IT', NULL, '2026-10-11 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (4, 'MATERIEL_OK', 'IT', NULL, '2026-10-12 13:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (5, 'Bernard', 'Julie', 'julie.bernard@flaktgroup.example', 'Contrôleuse de gestion', 'Finance', 'Olivier Roux', 'COMPTE_CREE', '2026-11-03', NULL, '["PC portable", "Écran", "Badge"]', NULL, '2026-10-13 09:00:00', '2026-10-16 15:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (5, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-13 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (5, 'VERIFICATION_IT', 'IT', NULL, '2026-10-14 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (5, 'MATERIEL_OK', 'IT', NULL, '2026-10-15 13:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (5, 'COMPTE_CREE', 'IT', 'Comptes AD, messagerie, VPN et ERP créés.', '2026-10-16 15:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (5, 'AD', 'ACTIF', 'julie.bernard', '2026-10-16 15:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (5, 'MAIL', 'ACTIF', 'julie.bernard@flaktgroup.example', '2026-10-16 15:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (5, 'VPN', 'ACTIF', 'julie.bernard-vpn', '2026-10-16 15:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (5, 'ERP', 'ACTIF', 'julie.bernard-erp', '2026-10-16 15:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (6, 'Petit', 'Thomas', 'thomas.petit@flaktgroup.example', 'Responsable logistique', 'Logistique', 'Marc Lefèvre', 'MANAGER_INFORME', '2026-11-06', NULL, '["PC portable", "Téléphone", "Badge"]', NULL, '2026-10-16 09:00:00', '2026-10-20 17:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (6, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-16 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (6, 'VERIFICATION_IT', 'IT', NULL, '2026-10-17 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (6, 'MATERIEL_OK', 'IT', NULL, '2026-10-18 13:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (6, 'COMPTE_CREE', 'IT', 'Comptes AD, messagerie, VPN et ERP créés.', '2026-10-19 15:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (6, 'MANAGER_INFORME', 'MANAGER', 'Accueil prévu à 9h, poste préparé.', '2026-10-20 17:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (6, 'AD', 'ACTIF', 'thomas.petit', '2026-10-20 17:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (6, 'MAIL', 'ACTIF', 'thomas.petit@flaktgroup.example', '2026-10-20 17:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (6, 'VPN', 'ACTIF', 'thomas.petit-vpn', '2026-10-20 17:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (6, 'ERP', 'ACTIF', 'thomas.petit-erp', '2026-10-20 17:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (7, 'Sow', 'Aïcha', 'aicha.sow@flaktgroup.example', 'Acheteuse', 'Finance', 'Olivier Roux', 'DEPART_DECLARE', '2026-11-09', '2026-12-25', '["PC portable", "Badge"]', NULL, '2026-10-19 09:00:00', '2026-10-24 19:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (7, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-19 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (7, 'VERIFICATION_IT', 'IT', NULL, '2026-10-20 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (7, 'MATERIEL_OK', 'IT', NULL, '2026-10-21 13:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (7, 'COMPTE_CREE', 'IT', 'Comptes AD, messagerie, VPN et ERP créés.', '2026-10-22 15:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (7, 'MANAGER_INFORME', 'MANAGER', 'Accueil prévu à 9h, poste préparé.', '2026-10-23 17:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (7, 'DEPART_DECLARE', 'RH', 'Fin de contrat.', '2026-10-24 19:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (7, 'AD', 'ACTIF', 'aicha.sow', '2026-10-24 19:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (7, 'MAIL', 'ACTIF', 'aicha.sow@flaktgroup.example', '2026-10-24 19:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (7, 'VPN', 'ACTIF', 'aicha.sow-vpn', '2026-10-24 19:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (7, 'ERP', 'ACTIF', 'aicha.sow-erp', '2026-10-24 19:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (8, 'Moreau', 'Nicolas', 'nicolas.moreau@flaktgroup.example', 'Développeur ERP', 'Informatique', 'Samir Belkacem', 'EN_SUIVI_MAIL', '2026-11-12', '2026-12-29', '["PC portable", "Écran", "Clavier / souris", "Badge"]', NULL, '2026-10-22 09:00:00', '2026-10-28 21:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (8, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-22 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (8, 'VERIFICATION_IT', 'IT', NULL, '2026-10-23 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (8, 'MATERIEL_OK', 'IT', NULL, '2026-10-24 13:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (8, 'COMPTE_CREE', 'IT', 'Comptes AD, messagerie, VPN et ERP créés.', '2026-10-25 15:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (8, 'MANAGER_INFORME', 'MANAGER', 'Accueil prévu à 9h, poste préparé.', '2026-10-26 17:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (8, 'DEPART_DECLARE', 'RH', 'Fin de contrat.', '2026-10-27 19:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (8, 'EN_SUIVI_MAIL', 'IT', 'Mails redirigés vers le manager pendant 30 jours.', '2026-10-28 21:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (8, 'AD', 'DESACTIVE', 'nicolas.moreau', '2026-10-28 21:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (8, 'MAIL', 'DESACTIVE', 'nicolas.moreau@flaktgroup.example', '2026-10-28 21:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (8, 'VPN', 'DESACTIVE', 'nicolas.moreau-vpn', '2026-10-28 21:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (8, 'ERP', 'DESACTIVE', 'nicolas.moreau-erp', '2026-10-28 21:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (9, 'Ould Ahmed', 'Fatima', 'fatima.ould-ahmed@flaktgroup.example', 'Chargée RH', 'Ressources humaines', 'Hélène Garnier', 'RAPPEL_ENVOYE', '2026-11-15', '2027-01-02', '["PC portable", "Badge"]', NULL, '2026-10-25 09:00:00', '2026-11-01 23:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (9, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-25 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (9, 'VERIFICATION_IT', 'IT', NULL, '2026-10-26 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (9, 'MATERIEL_OK', 'IT', NULL, '2026-10-27 13:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (9, 'COMPTE_CREE', 'IT', 'Comptes AD, messagerie, VPN et ERP créés.', '2026-10-28 15:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (9, 'MANAGER_INFORME', 'MANAGER', 'Accueil prévu à 9h, poste préparé.', '2026-10-29 17:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (9, 'DEPART_DECLARE', 'RH', 'Fin de contrat.', '2026-10-30 19:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (9, 'EN_SUIVI_MAIL', 'IT', 'Mails redirigés vers le manager pendant 30 jours.', '2026-10-31 21:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (9, 'RAPPEL_ENVOYE', 'IT', 'Rappel : PC portable et badge à restituer.', '2026-11-01 23:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (9, 'AD', 'DESACTIVE', 'fatima.ould-ahmed', '2026-11-01 23:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (9, 'MAIL', 'DESACTIVE', 'fatima.ould-ahmed@flaktgroup.example', '2026-11-01 23:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (9, 'VPN', 'DESACTIVE', 'fatima.ould-ahmed-vpn', '2026-11-01 23:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (9, 'ERP', 'DESACTIVE', 'fatima.ould-ahmed-erp', '2026-11-01 23:00:00');
INSERT INTO dossiers (id, nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, date_depart, materiel, commentaire, created_at, updated_at) VALUES (10, 'Laurent', 'Pierre', 'pierre.laurent@flaktgroup.example', 'Dessinateur industriel', 'R&D', 'Claire Fontaine', 'FERME', '2026-11-18', '2027-01-06', '["PC portable", "Écran", "Badge"]', NULL, '2026-10-28 09:00:00', '2026-11-06 01:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'DEMANDE_CREEE', 'RH', NULL, '2026-10-28 09:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'VERIFICATION_IT', 'IT', NULL, '2026-10-29 11:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'MATERIEL_OK', 'IT', NULL, '2026-10-30 13:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'COMPTE_CREE', 'IT', 'Comptes AD, messagerie, VPN et ERP créés.', '2026-10-31 15:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'MANAGER_INFORME', 'MANAGER', 'Accueil prévu à 9h, poste préparé.', '2026-11-01 17:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'DEPART_DECLARE', 'RH', 'Fin de contrat.', '2026-11-02 19:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'EN_SUIVI_MAIL', 'IT', 'Mails redirigés vers le manager pendant 30 jours.', '2026-11-03 21:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'RAPPEL_ENVOYE', 'IT', 'Rappel : PC portable et badge à restituer.', '2026-11-04 23:00:00');
INSERT INTO historique (dossier_id, statut, role, commentaire, `date`) VALUES (10, 'FERME', 'IT', 'Matériel restitué, comptes supprimés.', '2026-11-06 01:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (10, 'AD', 'SUPPRIME', 'pierre.laurent', '2026-11-06 01:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (10, 'MAIL', 'SUPPRIME', 'pierre.laurent@flaktgroup.example', '2026-11-06 01:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (10, 'VPN', 'SUPPRIME', 'pierre.laurent-vpn', '2026-11-06 01:00:00');
INSERT INTO acces (dossier_id, type, etat, identifiant, `date`) VALUES (10, 'ERP', 'SUPPRIME', 'pierre.laurent-erp', '2026-11-06 01:00:00');
ALTER TABLE dossiers AUTO_INCREMENT = 11;
