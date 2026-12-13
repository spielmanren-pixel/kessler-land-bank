@echo off
setlocal
cd /d "%~dp0"
set "N=node"
if exist "%~dp0runtime\node\node.exe" set "N=%~dp0runtime\node\node.exe"
"%N%" "%~dp0server\stop.js"
if errorlevel 9009 echo   Node.js was not found, so the game cannot be running from this folder.
timeout /t 4 >nul
