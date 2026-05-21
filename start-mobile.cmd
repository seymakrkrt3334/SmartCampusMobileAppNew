@echo off
chcp 65001 >nul
cd /d "%~dp0mobile"
if not exist "package.json" (
  echo HATA: mobile\package.json bulunamadi.
  pause
  exit /b 1
)
if not exist ".env" (
  echo UYARI: mobile\.env yok. .env.example dosyasini kopyalayip IP adresinizi yazin.
  echo   ipconfig ile IPv4 bulun, ornek:
  echo   EXPO_PUBLIC_API_URL=http://192.168.107.13:3001
  echo.
)
echo Mobile: %CD%
echo Metro onbellek temiz: npm start -c
echo.
npm start -c
pause
