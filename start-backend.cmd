@echo off
chcp 65001 >nul
cd /d "%~dp0backend"
if not exist "package.json" (
  echo HATA: backend\package.json bulunamadi.
  pause
  exit /b 1
)
echo Backend: %CD%
echo Ilk kurulum icin: npm run setup
echo.
npm start
pause
