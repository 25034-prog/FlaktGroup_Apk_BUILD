@echo off
chcp 65001 >nul
title FlaktGroup (Next.js) - Jour 1 vers Dernier jour
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [INFO] Node.js n'est pas installe.
  where winget >nul 2>nul
  if errorlevel 1 (
    echo Installe Node.js LTS depuis https://nodejs.org puis relance ce fichier.
    pause
    exit /b 1
  )
  echo Installation de Node.js LTS avec winget - accepte les conditions si on te le demande...
  winget install --id OpenJS.NodeJS.LTS -e --source winget
  echo.
  echo Node.js est installe. FERME cette fenetre puis relance lancer_demo.bat.
  pause
  exit /b 0
)

for /f "delims=" %%v in ('node -v') do echo Node.js %%v detecte.

if not exist "node_modules\next" (
  echo.
  echo === Installation des dependances - environ 200 Mo, une seule fois ===
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERREUR] npm install a echoue. Verifie ta connexion Internet puis relance.
    pause
    exit /b 1
  )
)

rem Module de la base de donnees : utile seulement en mode base, on continue meme s'il manque.
if not exist "node_modules\@neondatabase\serverless" (
  echo.
  echo === Ajout du module base de donnees ^(petit telechargement^) ===
  call npm install @neondatabase/serverless --no-save --no-audit --no-fund
  if errorlevel 1 echo [INFO] Module non installe : le mode demo fonctionne quand meme.
)

if not exist ".env.local" (
  echo.
  echo [INFO] Pas de fichier .env.local : mode DEMO, donnees gardees dans le navigateur.
  echo        Pour utiliser la base de donnees, cree .env.local avec DATABASE_URL - voir README.
  set NEXT_PUBLIC_USE_MOCK=true
)

echo.
echo === Lancement : l'application va s'ouvrir sur http://localhost:3000 ===
echo Pour arreter : Ctrl + C dans cette fenetre.
start "" cmd /c "timeout /t 8 >nul && start http://localhost:3000"
call npm run dev
pause
