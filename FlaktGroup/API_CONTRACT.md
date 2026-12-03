# Contrat d'API — FläktGroup « Jour 1 → Dernier jour »

Contrat commun entre l'application Flutter et les autres applications de l'équipe.
Un seul script PHP reçoit le paramètre `action` : `index.php?action=...`

## Règles générales

- Corps des requêtes POST : **JSON** (`Content-Type: application/json`).
  Côté PHP : `$body = json_decode(file_get_contents('php://input'), true);` (et non `$_POST`).
- En-tête `X-Role: RH | IT | MANAGER` envoyé à chaque POST (le champ `role` est aussi dans le corps).
- Dates : `YYYY-MM-DD` (DATE) et `YYYY-MM-DD HH:MM:SS` (DATETIME).
- Enveloppe de réponse **obligatoire** :

```json
{ "success": true,  "data": { }, "error": null }
{ "success": false, "data": null, "error": { "code": "TRANSITION_INVALIDE", "message": "Texte lisible" } }
```

| Code HTTP | Code d'erreur | Cas |
|---|---|---|
| 400 | `VALIDATION` | Champ manquant ou invalide |
| 403 | `ROLE_INTERDIT` | Rôle non autorisé pour cette action |
| 404 | `INTROUVABLE` | Dossier inexistant |
| 409 | `TRANSITION_INVALIDE` | Passage de statut interdit par la machine à états |
| 500 | `SERVEUR` | Erreur SQL / PHP |

## Statuts (colonne `statut`)

`DEMANDE_CREEE`, `VERIFICATION_IT`, `EN_PAUSE_INVESTISSEMENT`, `MATERIEL_OK`, `COMPTE_CREE`,
`MANAGER_INFORME`, `DEPART_DECLARE`, `EN_SUIVI_MAIL`, `RAPPEL_ENVOYE`, `FERME`

## Transitions autorisées (à vérifier aussi côté PHP)

| De | Vers | Rôles | Obligatoire |
|---|---|---|---|
| *(création)* | DEMANDE_CREEE | RH | formulaire |
| DEMANDE_CREEE | VERIFICATION_IT | IT | |
| VERIFICATION_IT | MATERIEL_OK | IT | |
| VERIFICATION_IT | EN_PAUSE_INVESTISSEMENT | IT | `commentaire` (motif) |
| EN_PAUSE_INVESTISSEMENT | MATERIEL_OK | IT, MANAGER | |
| MATERIEL_OK | COMPTE_CREE | IT | |
| COMPTE_CREE | MANAGER_INFORME | IT, MANAGER | |
| MANAGER_INFORME | DEPART_DECLARE | RH, MANAGER | `date_depart` |
| DEPART_DECLARE | EN_SUIVI_MAIL | IT | |
| EN_SUIVI_MAIL | RAPPEL_ENVOYE | IT | |
| RAPPEL_ENVOYE | FERME | IT | `materiel_restitue: true` |

Tableau PHP prêt à copier :

```php
$TRANSITIONS = [
  'DEMANDE_CREEE'           => ['VERIFICATION_IT' => ['IT']],
  'VERIFICATION_IT'         => ['MATERIEL_OK' => ['IT'], 'EN_PAUSE_INVESTISSEMENT' => ['IT']],
  'EN_PAUSE_INVESTISSEMENT' => ['MATERIEL_OK' => ['IT', 'MANAGER']],
  'MATERIEL_OK'             => ['COMPTE_CREE' => ['IT']],
  'COMPTE_CREE'             => ['MANAGER_INFORME' => ['IT', 'MANAGER']],
  'MANAGER_INFORME'         => ['DEPART_DECLARE' => ['RH', 'MANAGER']],
  'DEPART_DECLARE'          => ['EN_SUIVI_MAIL' => ['IT']],
  'EN_SUIVI_MAIL'           => ['RAPPEL_ENVOYE' => ['IT']],
  'RAPPEL_ENVOYE'           => ['FERME' => ['IT']],
];
```

---

## Endpoints

### `GET ?action=dossiers`
Paramètres facultatifs : `id`, `statut`, `q` (recherche).

Réponse : `data` = liste de dossiers (ou un seul dossier si `id` est fourni).

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "nom": "Martin",
      "prenom": "Léa",
      "email": "lea.martin@flaktgroup.example",
      "poste": "Ingénieure HVAC",
      "service": "R&D",
      "manager_nom": "Claire Fontaine",
      "statut": "VERIFICATION_IT",
      "date_arrivee": "2026-12-15",
      "date_depart": null,
      "materiel": ["PC portable", "Écran", "Badge"],
      "commentaire": "Prévoir un double écran",
      "historique": [
        { "statut": "DEMANDE_CREEE", "role": "RH", "commentaire": null, "date": "2026-12-03 18:00:00" },
        { "statut": "VERIFICATION_IT", "role": "IT", "commentaire": null, "date": "2026-12-03 19:10:00" }
      ],
      "acces": [],
      "created_at": "2026-12-03 18:00:00",
      "updated_at": "2026-12-03 19:10:00"
    }
  ],
  "error": null
}
```

> `historique` et `acces` peuvent être omis dans la liste : l'application recharge le dossier
> complet (`?action=dossiers&id=...`) à l'ouverture du détail.
> `materiel` peut être un tableau JSON ou une chaîne « PC portable, Badge ».

### `POST ?action=creer`
```json
{
  "nom": "Martin", "prenom": "Léa", "email": "lea.martin@flaktgroup.example",
  "poste": "Ingénieure HVAC", "service": "R&D", "manager_nom": "Claire Fontaine",
  "date_arrivee": "2026-12-15", "materiel": ["PC portable", "Badge"],
  "commentaire": null, "role": "RH"
}
```
Effet : insère le dossier avec `statut = DEMANDE_CREEE` + une ligne d'historique.
Réponse : le dossier complet (ou au minimum `{ "id": 12 }`).

### `POST ?action=etape`
```json
{ "id": 12, "statut_cible": "EN_PAUSE_INVESTISSEMENT", "statut": "EN_PAUSE_INVESTISSEMENT",
  "role": "IT", "commentaire": "Écran en rupture", "date_depart": null, "materiel_restitue": null }
```
Effet : vérifie la transition (sinon **409**), met à jour `statut` (+ `date_depart`),
ajoute une ligne d'historique. Réponse : le dossier complet (ou `{ "id": 12 }`).

### `GET ?action=acces&id=12`
Réponse : liste des comptes.
```json
{ "success": true, "data": [
  { "id": 121, "type": "AD", "etat": "ACTIF", "identifiant": "lea.martin", "date": "2026-12-04 10:00:00" }
], "error": null }
```

### `POST ?action=acces`
```json
{ "id": 12, "type": "MAIL", "etat": "DESACTIVE", "role": "IT" }
```
Effet : crée le compte s'il n'existe pas, sinon met à jour son état
(`ACTIF`, `DESACTIVE`, `SUPPRIME`). Réponse : la liste à jour des comptes du dossier.

L'application appelle automatiquement cet endpoint aux étapes `COMPTE_CREE` (ACTIF),
`EN_SUIVI_MAIL` (DESACTIVE) et `FERME` (SUPPRIME), pour les types AD, MAIL, VPN, ERP.
Si votre `?action=etape` le fait déjà, mettre `syncAccesAutomatique = false`
dans `lib/config/api_config.dart`.

### `POST ?action=supprimer`
```json
{ "id": 12, "role": "RH" }
```
Effet (RH uniquement, sinon **403**) : supprime le dossier, son historique et ses accès.
Réponse : `{ "id": 12 }`.

---

## Schéma MySQL suggéré

```sql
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
  materiel TEXT NULL,            -- JSON encodé
  commentaire TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE historique (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dossier_id INT NOT NULL,
  statut VARCHAR(40) NOT NULL,
  role VARCHAR(20) NOT NULL,
  commentaire TEXT NULL,
  date DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dossier_id) REFERENCES dossiers(id) ON DELETE CASCADE
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE acces (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dossier_id INT NOT NULL,
  type VARCHAR(20) NOT NULL,
  etat VARCHAR(20) NOT NULL DEFAULT 'ACTIF',
  identifiant VARCHAR(190) NULL,
  date DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_dossier_type (dossier_id, type),
  FOREIGN KEY (dossier_id) REFERENCES dossiers(id) ON DELETE CASCADE
) DEFAULT CHARSET=utf8mb4;
```

## En-têtes PHP indispensables (CORS, pour Flutter Web)

À placer tout en haut du script PHP :

```php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-Role');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
```
