@echo off
rem PC Boost - double-click me. Windows asks for admin rights; click "Yes".
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\PCBoost.ps1" -Mode menu
echo.
pause
