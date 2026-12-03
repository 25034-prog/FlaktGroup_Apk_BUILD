# FläktGroup · Jour 1 → Dernier jour — version Next.js

Même application que la version Flutter (dossier parent), réécrite en **Next.js + React + TypeScript**.
Trois rôles (RH, IT, Manager), 10 statuts, une machine à états unique, et la même API REST PHP/MySQL
(contrat inchangé : voir `../API_CONTRACT.md`).

## Lancer (le plus simple)

Double-clic sur **`lancer_demo.bat`** :
1. vérifie Node.js (propose de l'installer avec winget s'il manque),
2. installe les dépendances la première fois (`npm install`, ~200 Mo),
3. ouvre l'application sur http://localhost:3000 en **mode démo** (10 dossiers fictifs, un par statut).

## Lancer à la main

```bash
npm install
npm run dev
```

## Brancher l'API PHP réelle

Copier `.env.local.example` en `.env.local`, puis :

```
NEXT_PUBLIC_USE_MOCK=false
NEXT_PUBLIC_API_URL=http://localhost/abou/api/index.php
```

Relancer `npm run dev`. Le PHP doit envoyer les en-têtes **CORS** (voir `../API_CONTRACT.md`),
car l'application tourne sur le port 3000 et l'API sur le port 80.

## Servir depuis WAMP (sans Node le jour de la démo)

```bash
set NEXT_PUBLIC_BASE_PATH=/abou/FlaktGroup/next-app/out
npm run build
```

Le dossier `out/` contient un site statique : http://localhost/abou/FlaktGroup/next-app/out/

## Architecture

```
app/                       Pages (App Router)
├── page.tsx               Sélecteur de rôle
├── dossiers/page.tsx      Tableau de bord (compteurs, recherche, filtres)
├── dossiers/nouveau/      Formulaire RH d'arrivée
└── dossier/page.tsx       Détail : stepper, actions, accès, timeline (?id=12)
components/                StatutBadge, DossierCard, LifecycleStepper, Timeline, ActionPanel…
context/                   RoleContext, DossiersContext (état + actions), ToastContext
lib/
├── workflow.ts            ★ LA machine à états (qui peut faire quoi)
├── referentiel.ts         Libellés, couleurs, icônes
├── types.ts               Modèle de données
├── normalisation.ts       Conversions tolérantes des réponses PHP/MySQL
└── api/                   ApiService : http.ts (PHP) et mock.ts (démo dans le navigateur)
```

## Connexion (e-mail + mot de passe)

Au premier lancement, l'application est **vide** et trois comptes existent :

| Rôle | E-mail | Mot de passe initial |
|---|---|---|
| RH | `rh@supnum.mr` | `Rh@2026!` |
| IT | `it@supnum.mr` | `It@2026!` |
| Manager | `manager@supnum.mr` | `Manager@2026!` |

Chacun peut changer son e-mail et son mot de passe dans **Mon compte**
(mot de passe : 8 caractères minimum, au moins une lettre et un chiffre).

Quand les RH créent un **nouveau membre**, son compte employé est créé avec l'e-mail saisi
et un **mot de passe temporaire** affiché à l'écran ; un bandeau lui demande de le remplacer.
Comptes stockés dans le navigateur, mots de passe en empreinte SHA-256.

Pour repartir de zéro : F12 → Application → Local Storage → supprimer les clés `flakt_…`.

## Envoi automatique des identifiants par e-mail (EmailJS)

1. Créer un compte gratuit sur https://www.emailjs.com
2. **Email Services** → *Add New Service* → Gmail (ou autre) → noter le **Service ID**.
3. **Email Templates** → *Create New Template* :
   - *To Email* : `{{to_email}}`
   - *Subject* : `{{subject}}`
   - *Content* : `{{message}}`
   → noter le **Template ID**.
4. **Account** → noter la **Public Key**.
5. Coller les 3 valeurs dans `lib/config.ts` (bloc `emailjs`), enregistrer.

Sans configuration, le bouton « Envoyer par e-mail » ouvre la messagerie avec le message déjà rédigé.

## Scénario de démo (≈ 3 min)

1. Connexion **RH** (`rh@supnum.mr`) → « Nouveau membre » → crée « Amina Diop » → noter son mot de passe temporaire.
2. Se déconnecter → connexion **IT** → « Prendre en charge » → « Matériel manquant » (motif).
3. Connexion **Manager** → « Investissement validé ».
4. Connexion **IT** → « Créer les comptes » → « Manager informé ».
5. Connexion avec l'e-mail d'**Amina** → **Mon compte** (nouveau mot de passe) → **Mon espace** : parcours, comptes, historique.
6. RH déclare le départ → IT : suivi mail → rappel → « Fermer définitivement ».

En mode démo, les données restent dans le navigateur ; « Réinitialiser la démo » sur l'écran d'accueil
remet les 10 dossiers d'origine.
