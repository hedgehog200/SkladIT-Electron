@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Склад ИТ-активов
if not exist node_modules (
  echo Первый запуск: устанавливаю зависимости...
  call npm install || goto :error
)
call npm start
if errorlevel 1 goto :error
exit /b 0

:error
echo.
echo Не удалось запустить приложение. Проверьте, что установлен Node.js 20+.
pause
exit /b 1
