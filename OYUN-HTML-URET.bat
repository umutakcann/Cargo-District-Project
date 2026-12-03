@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules call npm ci
call npm run typecheck || (echo Tur hatasi var, HTML uretilmedi. & pause & exit /b 1)
call npm run build:single || (pause & exit /b 1)
if exist "..\Oyna" copy /Y "dist-single\index.html" "..\Oyna\cargo-district.html" >nul && echo Oyna\cargo-district.html guncellendi.
echo Hazir: dist-single\index.html
pause
