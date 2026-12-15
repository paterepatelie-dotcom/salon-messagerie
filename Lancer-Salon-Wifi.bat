@echo off
chcp 65001 >nul
title Salon wifi
cd /d "%~dp0"

echo.
echo  ==== Salon wifi ====
echo.

rem --- 1. Droits administrateur (necessaires pour ouvrir le pare-feu) ---
net session >nul 2>&1
if %errorlevel%==0 goto :admin
echo  Windows va demander l'autorisation d'ouvrir le pare-feu. Cliquez sur Oui.
set "ARGS="
if not "%~1"=="" set "ARGS=-ArgumentList '%~1'"
powershell -NoProfile -Command "Start-Process -FilePath '%~f0' %ARGS% -Verb RunAs"
if errorlevel 1 echo  Autorisation refusee : sans elle, les autres appareils risquent de ne pas pouvoir se connecter. & pause
exit /b

:admin
rem --- 2. Pare-feu : autoriser le port 3000 (tous types de reseaux) ---
netsh advfirewall firewall delete rule name="Salon wifi" >nul 2>&1
netsh advfirewall firewall add rule name="Salon wifi" dir=in action=allow protocol=TCP localport=3000 profile=any >nul 2>&1
if %errorlevel%==0 (echo  Pare-feu : port 3000 ouvert.) else (echo  Pare-feu : impossible d'ouvrir le port 3000.)

rem --- 3. Node.js est-il installe ? ---
where node >nul 2>nul
if %errorlevel%==0 goto :nodeok
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%" & goto :nodeok

echo  Node.js n'est pas installe. Installation automatique en cours...
where winget >nul 2>nul
if not %errorlevel%==0 (
  echo  Installation automatique impossible : winget est absent.
  echo  Installez Node.js a la main : https://nodejs.org puis relancez ce fichier.
  start "" https://nodejs.org
  pause
  exit /b 1
)
winget install -e --id OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%" & goto :nodeok
echo  Node.js a ete installe, mais Windows doit le recharger.
echo  Fermez cette fenetre et double-cliquez de nouveau sur ce fichier.
pause
exit /b 0

:nodeok
rem --- 4. Mode internet (optionnel) ---
set "REQUIRE_PASSWORD="
if /i "%~1"=="internet" goto :tunnel
if /i "%~1"=="internet2" goto :tunnel2
goto :serve

:tunnel
set "REQUIRE_PASSWORD=1"
where cloudflared >nul 2>nul
if %errorlevel%==0 goto :starttunnel
if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" set "PATH=%ProgramFiles(x86)%\cloudflared;%PATH%" & goto :starttunnel
if exist "%ProgramFiles%\cloudflared\cloudflared.exe" set "PATH=%ProgramFiles%\cloudflared;%PATH%" & goto :starttunnel
echo  Installation de l'outil d'acces par internet (cloudflared)...
winget install -e --id Cloudflare.cloudflared --silent --accept-package-agreements --accept-source-agreements
if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" set "PATH=%ProgramFiles(x86)%\cloudflared;%PATH%" & goto :starttunnel
if exist "%ProgramFiles%\cloudflared\cloudflared.exe" set "PATH=%ProgramFiles%\cloudflared;%PATH%" & goto :starttunnel
echo  Impossible d'installer cloudflared automatiquement.
echo  Fermez cette fenetre et relancez ce fichier, ou installez-le : https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
pause
exit /b 1

:starttunnel
echo.
echo  Une 2e fenetre va s'ouvrir : l'adresse publique (https://xxxx.trycloudflare.com) y apparait au bout de quelques secondes.
echo  Donnez-la, avec le mot de passe, aux personnes qui doivent se connecter. Elle change a chaque lancement.
start "Adresse internet du salon" cloudflared tunnel --url http://localhost:3000
goto :serve

:tunnel2
rem Mode de secours : tunnel SSH sur le port 443 (passe sur la plupart des reseaux restrictifs)
set "REQUIRE_PASSWORD=1"
where ssh >nul 2>nul
if not %errorlevel%==0 (
  echo  Le client SSH de Windows est absent.
  echo  Activez-le : Parametres ^> Systeme ^> Fonctionnalites facultatives ^> Client OpenSSH.
  pause
  exit /b 1
)
echo.
echo  Une 2e fenetre va s'ouvrir. Si elle demande "Password", appuyez simplement sur Entree.
echo  L'adresse publique https://xxxx.pinggy.link y apparait au bout de quelques secondes.
echo  Elle change a chaque lancement et le tunnel dure 60 minutes (gratuit), puis relancez.
start "Adresse internet du salon" ssh -p 443 -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R0:127.0.0.1:3000 free.pinggy.io

:serve
echo.
echo  Demarrage du serveur... Choisissez le mot de passe ci-dessous, le navigateur s'ouvrira ensuite tout seul.
echo  Gardez cette fenetre OUVERTE tant que le salon est utilise.
echo.
node server.js

echo.
echo  Le serveur s'est arrete.
pause
