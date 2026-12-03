# FläktGroup · Jour 1 → Dernier jour — Nuit de l'Info 2026

Application de gestion du cycle de vie d'un collaborateur, de la demande d'arrivée par les RH
jusqu'à la fermeture définitive de ses comptes par l'IT.

| Dossier | Contenu |
|---|---|
| `next-app/` | Application web **Next.js + React + TypeScript** (interface RH, IT, Manager, Employé) |
| `api/` | API REST **PHP 8 + MySQL** (`index.php`, `schema.sql`) |
| `API_CONTRACT.md` | Contrat d'échange JSON entre l'application et l'API |

## Lancer l'application

```bash
cd next-app
npm install
npm run dev
```
Puis ouvrir http://localhost:3000 (ou double-clic sur `next-app/lancer_demo.bat` sous Windows).

## Comptes de départ

| Rôle | E-mail | Mot de passe |
|---|---|---|
| RH | rh@supnum.mr | Rh@2026! |
| IT | it@supnum.mr | It@2026! |
| Manager | manager@supnum.mr | Manager@2026! |

Les employés reçoivent leurs identifiants à la création de leur dossier par les RH.
Voir `next-app/README.md` pour le détail (workflow, e-mails, déploiement).
