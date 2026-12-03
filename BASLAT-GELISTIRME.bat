@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js bulunamadi. https://nodejs.org adresinden Node.js 22 LTS kurup tekrar calistirin. & pause & exit /b 1)
if not exist node_modules (
  echo Ilk kurulum: paketler indiriliyor ^(bir kez, birkac dakika^)...
  call npm ci || (echo Kurulum basarisiz. & pause & exit /b 1)
)
echo Oyun gelistirme modunda aciliyor. Dosya kaydedince tarayici kendini yeniler. Kapatmak icin bu pencerede Ctrl+C.
call npm run dev -- --open "/?debug=1"
pause
