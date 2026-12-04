# FläktGroup · Jour 1 → Dernier jour — version Next.js

Application **Next.js + React + TypeScript** : trois rôles (RH, IT, Manager) + espace employé,
10 statuts et une machine à états unique. Les données sont enregistrées dans le navigateur.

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

## Base de données (PostgreSQL / Neon)

Les dossiers, l'historique, les accès et **les comptes** sont stockés dans une base PostgreSQL
hébergée gratuitement par **Neon** (intégration Vercel). L'API est dans `app/api/route.ts`
(même contrat `?action=`), les tables sont créées automatiquement au premier appel, et les
3 comptes RH / IT / Manager sont ajoutés si la base est vide.

| Table | Contenu |
|---|---|
| `dossiers` | nom, prénom, e-mail, statut, dates, matériel |
| `historique` | chaque étape : statut, rôle, commentaire, date |
| `acces` | AD / MAIL / VPN / ERP par dossier |
| `comptes` | e-mail, mot de passe chiffré (scrypt), rôle, dossier lié |

**Sur Vercel** : projet → *Storage* → *Create Database* → *Neon* → *Connect* (ajoute `DATABASE_URL`),
puis *Settings → Environment Variables* → `SESSION_SECRET` = une longue phrase secrète → *Redeploy*.

**En local** : créer `next-app/.env.local` :

```
DATABASE_URL=postgresql://...   (copier depuis Vercel → Storage → Neon → .env.local)
SESSION_SECRET=une-longue-phrase-secrete
```

Sans `.env.local`, `lancer_demo.bat` démarre en **mode démo** (`NEXT_PUBLIC_USE_MOCK=true`) :
les données restent dans le navigateur.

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

## Envoi automatique des identifiants par e-mail (Gmail)

À la création d'un membre, le serveur envoie l'e-mail de bienvenue (lien du site, adresse de
connexion, mot de passe temporaire) depuis une vraie adresse Gmail.

1. Sur la Gmail d'envoi (ex. supnumgpis@gmail.com) : activer la **validation en deux étapes**
   (https://myaccount.google.com/security).
2. Créer un **mot de passe d'application** : https://myaccount.google.com/apppasswords
3. Vercel → projet → *Settings* → *Environment Variables* :
   - `GMAIL_USER` = l'adresse Gmail
   - `GMAIL_APP_PASSWORD` = le code de 16 lettres
4. *Redeploy*. Le code est dans `lib/serveur/email.ts` (jamais envoyé au navigateur).

En mode démo (sans serveur), le bouton « Envoyer par e-mail » ouvre la messagerie avec le texte prêt.

## Scénario de démo (≈ 3 min)

1. Connexion **RH** (`rh@supnum.mr`) → « Nouveau membre » → crée « Amina Diop » → noter son mot de passe temporaire.
2. Se déconnecter → connexion **IT** → « Prendre en charge » → « Matériel manquant » (motif).
3. Connexion **Manager** → « Investissement validé ».
4. Connexion **IT** → « Créer les comptes » → « Manager informé ».
5. Connexion avec l'e-mail d'**Amina** → **Mon compte** (nouveau mot de passe) → **Mon espace** : parcours, comptes, historique.
6. RH déclare le départ → IT : suivi mail → rappel → « Fermer définitivement ».

En mode démo, les données restent dans le navigateur ; « Réinitialiser la démo » sur l'écran d'accueil
remet les 10 dossiers d'origine.
