# FläktGroup · Jour 1 → Dernier jour (application Flutter)

Application Flutter (mobile et web) du défi FläktGroup de la Nuit de l'Info 2026. Elle gère le cycle de vie complet d'un collaborateur, de la demande d'arrivée par les RH jusqu'à la fermeture définitive de son compte par l'IT, en consommant l'API REST PHP/MySQL de l'équipe.

## 1. Lancer le projet

Ce dossier contient le code (`lib/`, `test/`, `pubspec.yaml`). Les dossiers propres à chaque plateforme (`android/`, `web/`…) se génèrent avec `flutter create`, qui **ne remplace pas** les fichiers déjà présents :

```bash
cd flaktgroup_app
flutter create . --project-name flaktgroup_app --platforms=android,web
flutter pub get
flutter test
flutter run -d chrome
```

Pour un émulateur Android : `flutter run -d emulator-5554`.

### Adresse de l'API

L'adresse est choisie automatiquement dans `lib/config.dart` :

| Cible | URL utilisée |
|---|---|
| Web (Chrome) | `http://localhost/flaktgroup/api.php` |
| Émulateur Android | `http://10.0.2.2/flaktgroup/api.php` (10.0.2.2 = le PC) |
| Téléphone réel | à forcer avec l'adresse IP du PC (voir ci-dessous) |

```bash
flutter run --dart-define=API_URL=http://192.168.1.20/flaktgroup/api.php
```

## 2. Petits réglages côté serveur et Android

**CORS (indispensable pour Flutter Web).** Ajouter en haut de `api.php` :

```php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
```

**Android en HTTP (non chiffré).** Après `flutter create`, dans `android/app/src/main/AndroidManifest.xml` :

```xml
<uses-permission android:name="android.permission.INTERNET"/>
<application
    android:usesCleartextTraffic="true"
    ...>
```

## 3. Architecture

```
lib/
├── main.dart              Point d'entrée : thème, langue FR/EN, écran d'accueil
├── config.dart            Adresse de l'API, délai réseau, managers par défaut
├── theme.dart             Charte (#F8FAFC, #0B4F8A, #1B6E3C, #FF9800, #FFF4CC)
├── l10n.dart              Textes FR / EN — context.tr('cle')
├── utils.dart             Recherche sans accents, formatage des dates
├── models/
│   ├── statut.dart        Les 10 statuts + la machine à états (qui fait quoi)
│   ├── role.dart          RH (Camille Durand), IT (Karim Benali), MANAGER (Lars Andersson)
│   ├── dossier.dart       Un dossier (?action=dossiers)
│   ├── historique.dart    Détail : historique + notifications
│   ├── acces.dart         Réponse de ?action=acces
│   ├── manager.dart       Manager + langue selon le pays
│   └── json_utils.dart    Lecture tolérante du JSON PHP ("3" → 3, "1" → true)
├── services/
│   └── api_service.dart   Tous les appels HTTP, avec gestion des erreurs
├── screens/
│   ├── role_select_screen.dart       Choix du rôle + badges
│   ├── dashboard_screen.dart         Filtres, recherche, liste
│   ├── nouvelle_arrivee_screen.dart  Formulaire RH
│   └── dossier_detail_screen.dart    Fiche : accès, actions, étapes, historique
└── widgets/               Éléments réutilisables (badges, cartes, frise…)
```

**La machine à états** (`models/statut.dart`) est la seule source de vérité de l'interface : `statut.actionsPour(role)` donne les boutons à afficher et alimente le filtre « À traiter par moi ». Le serveur PHP reste juge en dernier ressort : s'il refuse une transition, son message s'affiche tel quel.

## 4. Endpoints utilisés

| Méthode | Endpoint | Utilisation |
|---|---|---|
| GET | `?action=dossiers` | Tableau de bord, compteurs de l'accueil |
| GET | `?action=dossier_detail&id={id}` | Fiche : dossier, historique, notifications |
| POST | `?action=creer` | Formulaire RH |
| POST | `?action=etape&id={id}` | Boutons d'action (et formulaire de départ) |
| GET | `?action=acces&id={id}` | Badge « Accès applications externes : OUVERT / BLOQUÉ » |
| GET | `?action=managers` | *Facultatif* : liste du formulaire (sinon `config.dart` + dossiers) |

Erreurs reconnues : `{"error": "..."}`, `{"erreur": "..."}`, `{"success": false, "message": "..."}`, codes HTTP 4xx/5xx, réponse non JSON (erreur PHP affichée en HTML).

## 5. Hypothèses à vérifier avec le backend

- **Manager de démo.** Lars Andersson a l'id **3**, dans `models/role.dart` et `config.dart`. Ses dossiers sont aussi reconnus par son nom.
- **Badge de l'accueil.** Il compte les dossiers en attente pour chaque rôle. L'API n'a pas de liste globale de notifications non lues : si vous ajoutez `?action=notifications&role=…`, il suffit de remplacer `_compteur()` dans `role_select_screen.dart`.
- **Champs des notifications.** Plusieurs noms sont acceptés : `message`/`contenu`, `sujet`/`objet`, `destinataire`, `langue`, `lu`, `date_envoi`/`date`.

## 6. Scénario de démo (environ 3 minutes)

1. **RH** : *+ Nouvelle arrivée*, avec Lars comme manager.
2. **IT** : le dossier est en tête, avec le bandeau orange « Action attendue de vous ». Commencer la vérification, puis *Matériel indisponible* : le dossier passe dans le filtre « En pause ».
3. **IT** : *Matériel reçu*, puis *Créer le compte*. L'email est généré et le badge d'accès passe à **OUVERT**.
4. **IT** : *Envoyer le récapitulatif*, en anglais car Lars est en Suède.
5. **Manager** : l'interface s'affiche en anglais, en consultation seule.
6. **RH** : *Déclarer le départ* (date et 30 jours de suivi).
7. **IT** : démarrer le suivi mail, envoyer les rappels, puis *Fermer définitivement* (avec confirmation). Le badge passe à **BLOQUÉ**.
