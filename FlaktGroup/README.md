# FläktGroup · Jour 1 → Dernier jour — Nuit de l'Info 2026

Application web **Next.js + React + TypeScript** qui suit le cycle de vie d'un collaborateur :
de la demande d'arrivée par les RH jusqu'à la fermeture définitive de ses comptes par l'IT.

- Connexion par e-mail et mot de passe (RH, IT, Manager, Employé)
- Tableau de bord avec indicateurs, filtres et recherche
- Machine à états : 10 statuts, actions selon le rôle
- Espace employé personnel et gestion de compte (e-mail, mot de passe)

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
Détails : `next-app/README.md`.
