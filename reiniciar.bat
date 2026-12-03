@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [1/4] Deteniendo el servidor anterior en el puerto 3000...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000" ^| findstr LISTENING') do taskkill /f /pid %%a >nul 2>nul
echo [2/4] Restableciendo la contrasena del administrador...
node reset-admin.js || (pause & exit /b 1)
echo [3/4] Iniciando el servidor...
start "InventaPyME servidor" cmd /k node server.js
timeout /t 6 /nobreak >nul
echo [4/4] Cargando datos de demostracion...
for /f "tokens=2 delims==" %%a in ('findstr /b "ADMIN_PASS_INICIAL=" .env') do set ADMIN_PASS=%%a
node pruebas\demo.mjs
start "" http://localhost:3000
echo.
echo Listo. Usuario: admin@inventapyme.com  Contrasena: valor de ADMIN_PASS_INICIAL en .env
pause
