@echo off
chcp 65001 >nul
title Publier sur GitHub + Vercel
cd /d "%~dp0"

echo === Fichiers modifies ===
git status --short
echo.
set "MSG="
set /p MSG=Message du commit (Entree = "Mise a jour") : 
if "%MSG%"=="" set "MSG=Mise a jour"

git add .
git commit -m "%MSG%"

echo.
echo === Envoi vers GitHub (25034-prog) ===
git push
echo.
echo === Envoi vers le depot relie a Vercel (abou25069) ===
git push vercel main

echo.
echo Termine. Le site https://flaktgroup.vercel.app se met a jour dans 1 a 2 minutes.
pause
