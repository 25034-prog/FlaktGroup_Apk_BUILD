# FläktGroup — Parcours d’arrivée « Jour 1 → Dernier jour »

## Tâche 1 : demande de compte RH → vérification matériel IT → pauses / investissements → création du compte

Application web **Node.js sans aucune dépendance** : serveur HTTP natif, base **SQLite native** (`node:sqlite`), HTML rendu côté serveur, CSS moderne et JavaScript léger d’amélioration progressive. Tout fonctionne sans JavaScript ; le JS ajoute le filtrage instantané, la validation immédiate et les raccourcis clavier.

### Lancer

Prérequis : **Node.js 22.5 ou plus** (testé avec Node 22.23). Pas de `npm install` nécessaire.

```bash
cd flakt_app
```

```bash
npm start
```

Ouvrir ensuite <http://localhost:3000/tache1>. La base `data/flakt.db` est créée au premier démarrage avec des données de démonstration : 10 dossiers couvrant tous les statuts, 5 profils.

| Commande | Rôle |
|---|---|
| `npm start` | démarre le serveur (`PORT`, `FLAKT_DB`, `FLAKT_DEMO=0` configurables) |
| `npm run dev` | démarre le serveur et le relance à chaque modification |
| `npm test` | lance les 18 tests (métier, jours ouvrés, HTTP de bout en bout, absence de 404) |
| `npm run db:reset` | supprime la base ; la démo est rechargée au prochain démarrage |

### Tester le parcours (5 minutes)

1. **Mon profil** (en haut à droite) → *Claire Martin (RH)* → **Nouvelle demande**. Choisissez un pays : le fuseau et la langue se remplissent automatiquement. Envoyez le formulaire.
2. Changez pour *Lars Johansson (IT)* → ouvrez le dossier → **Prendre en charge et vérifier le matériel**.
3. Passez une ligne à « À commander », puis utilisez **Demander un investissement** : le dossier passe automatiquement *En pause – attente d’investissement*. Le bouton **Reprendre** est désactivé et sa raison est affichée.
4. Changez pour *Thomas Weber (Manager)* → **Investissements** → **Approuver**.
5. Revenez sur le profil IT → **Reprendre** → passez les lignes restantes à « Disponible » → **Créer le compte** (identifiant proposé automatiquement) → **Confirmer l’envoi des accès**.
6. **Activer** est possible à partir de la date d’arrivée (voir le dossier d’*Emma Wilson*). Ensuite, avec le profil RH, utilisez **Clôturer**.
7. À tout moment : **Relancer** (au plus une relance par jour ouvré), **Mettre en pause** (informations RH ou livraison), **Annuler** (RH).

### Organisation du code

```
flakt_app/
├── server.js                    point d’entrée
├── src/
│   ├── app.js                   assemblage : routes, fichiers statiques, erreurs 404/405/500
│   ├── core/                    socle technique réutilisable (aucune règle métier)
│   │   ├── http.js  router.js   cookies, corps de requête, messages flash, routeur
│   │   ├── html.js              gabarits HTML avec échappement automatique (protection XSS)
│   │   ├── composants.js        gabarit de page, badges, boutons accessibles, champs
│   │   └── erreurs.vues.js
│   ├── db/
│   │   ├── schema.sql           schéma complet (Tâche 1 + liaisons Tâche 2)
│   │   ├── database.js          connexion, migrations, transactions imbriquables
│   │   └── seed.js              données de démo, générées via les vrais services
│   ├── domain/                  LOGIQUE MÉTIER (sans HTTP) : réutilisable par la Tâche 2
│   │   ├── statuts.js           statuts, sous-étapes, transitions, rôles autorisés, délais prévus
│   │   ├── joursOuvres.js       calculs en jours ouvrés (lundi–vendredi)
│   │   ├── referentiels.js      pays, fuseaux, langues, matériel, rôles
│   │   ├── dossiers.service.js  création, validation, transitions, délais, actions et raisons de blocage
│   │   ├── materiel.service.js  lignes de matériel
│   │   ├── investissements.service.js  création (T1) et décision (point d’entrée T2)
│   │   ├── relances.service.js  relances et échéances
│   │   ├── historique.js  depot.js  horloge.js  erreurs.js
│   ├── profil/                  GESTION UTILISATEUR / PROFIL (indépendante)
│   │   ├── utilisateurs.js      acteurs, rôles, utilisateur courant (remplaçable par un SSO)
│   │   ├── routes.js  views/
│   ├── tache1/                  INTERFACE TÂCHE 1 (routes et vues uniquement)
│   │   ├── routes.js
│   │   └── views/  tableau, formulaireDossier, detail, investissements, aide
│   └── api/routes.js            API JSON (liaison Tâche 2)
├── public/css/app.css  public/js/app.js  public/favicon.svg
└── tests/                       node:test
```

### Routes

| Méthode | URL | Description |
|---|---|---|
| GET | `/` → `/tache1` | tableau de bord (recherche, filtres, indicateurs) |
| GET | `/tache1/aide` | légende des statuts, droits, raccourcis clavier |
| GET/POST | `/tache1/dossiers/nouveau`, `/tache1/dossiers` | formulaire puis création d’une demande |
| GET | `/tache1/dossiers/:id` | fiche complète du dossier |
| GET/POST | `/tache1/dossiers/:id/modifier` | modification (RH, étape *Demande créée* ou pause *infos RH*) |
| POST | `/tache1/dossiers/:id/transitions/:action` | `DEMARRER_VERIF`, `METTRE_EN_PAUSE`, `REPRENDRE`, `CREER_COMPTE`, `ENVOYER_ACCES`, `ACTIVER`, `CLOTURER`, `ANNULER` |
| POST | `/tache1/dossiers/:id/materiel[/:ligne[/supprimer]]` | ajout, mise à jour ou retrait d’une ligne de matériel |
| POST | `/tache1/dossiers/:id/investissements` | demande d’investissement (met le dossier en pause) |
| GET / POST | `/tache1/investissements`, `/tache1/investissements/:id/decision` | liste des demandes et décision (provisoire) |
| POST | `/tache1/dossiers/:id/relances` | relance |
| GET / POST | `/profil`, `/profil/changer`, `/profil/preferences` | profil |
| GET | `/api/sante`, `/api/referentiels`, `/api/dossiers`, `/api/dossiers/:id`, `/api/investissements` | API JSON |
| POST | `/api/investissements/:id/decision` | décision d’investissement (en-tête `X-Utilisateur-Id`) |

Toute URL inconnue affiche une page 404 avec des liens de retour. Un GET sur une URL d’action affiche une page 405 explicative.

### Cycle de vie

```
DEMANDE_CREEE ──► VERIF_MATERIEL ──► COMPTE_CREE ──► ACTIF ──► CLOTURE
  (SOUMISE)      (EN_COURS|MATERIEL_OK) (IDENTIFIANTS_GENERES   (PREMIERE_   (TERMINE|ANNULE)
      │  ▲             │  ▲               |ACCES_ENVOYES)         CONNEXION)
      ▼  │             ▼  │
     EN_PAUSE (ATTENTE_INFO_RH | ATTENTE_LIVRAISON | ATTENTE_INVESTISSEMENT) → reprise vers le statut d’origine
```

Délais prévus, en jours ouvrés : demande 1, vérification 3, pause 5, compte 2, actif 5. Indicateurs :
- ✔️ **Dans les délais** ;
- ⚠️ **En retard** : délai de l’étape dépassé ;
- ⏰ **À risque** : arrivée dans 2 jours ouvrés ou moins et compte non créé.

Chaque événement est inscrit dans `historique` : création, modification, transition, matériel, investissement, relance.

### Accessibilité

- Chaque état associe une icône et un texte, jamais la couleur seule. L’étape en cours est signalée par `aria-current="step"`.
- Les boutons indisponibles restent focalisables (`aria-disabled`). La raison est toujours visible et reliée au bouton par `aria-describedby` ; un clic l’annonce aux lecteurs d’écran.
- Lien d’évitement, repères ARIA (landmarks), focus très visible et résumé des erreurs avec liens vers les champs.
- Messages annoncés via `aria-live`. Raccourcis clavier : `/`, `n`, `?`, `Échap`.
- Mise en page responsive : les tableaux deviennent des cartes sur mobile. Préférences `prefers-reduced-motion` et `forced-colors` respectées.
- En-têtes de sécurité stricts (CSP sans script ni style en ligne).

### Liaison avec la Tâche 2

| Point de liaison | Où |
|---|---|
| Table `demandes_investissement` : `statut`, `valideur_id`, `decide_le`, `ref_suivi_externe` (n° de commande) | `src/db/schema.sql` |
| `deciderInvestissement(db, id, { decision, commentaire, ref_suivi_externe }, acteur)` : met à jour les lignes (Commandé / Indisponible) et l’historique du dossier | `src/domain/investissements.service.js` |
| Statut `EN_VALIDATION` prévu (circuit de validation à plusieurs niveaux) | `STATUTS_INVESTISSEMENT` |
| Statut de ligne `COMMANDE` → `LIVRE` (suivi de livraison) ; sous-étape de pause `ATTENTE_LIVRAISON` | `STATUTS_LIGNE`, `materiel.service.js` |
| API JSON `/api/dossiers/:id` (dossier, matériel, investissements, historique, actions) et `POST /api/investissements/:id/decision` | `src/api/routes.js` |
| Ajouter `src/tache2/routes.js` et l’enregistrer dans `src/app.js` (une ligne), plus une entrée dans `NAVIGATION` | `src/app.js`, `src/core/composants.js` |
| Profils/rôles partagés, authentification remplaçable à un seul endroit | `src/profil/utilisateurs.js` |
| Transitions à brancher : `ACTIF` → départ (« dernier jour ») via de nouvelles entrées dans `TRANSITIONS` | `src/domain/statuts.js` |

La décision d’investissement de la page **Investissements** est volontairement simplifiée et marquée « provisoire » : elle permet de tester la Tâche 1 de bout en bout en attendant la Tâche 2.
