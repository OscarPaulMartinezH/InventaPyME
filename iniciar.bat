@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js no esta instalado. Descarguelo de https://nodejs.org ^(version LTS^) y vuelva a intentar. & pause & exit /b 1)
if not exist node_modules\express call npm install
node iniciar-local.js
pause
