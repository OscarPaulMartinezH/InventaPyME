@echo off
chcp 65001 >nul
cd /d "%~dp0"
for /f "tokens=2 delims==" %%a in ('findstr /b "ADMIN_PASS_INICIAL=" .env') do set ADMIN_PASS=%%a
node pruebas\demo.mjs
pause
