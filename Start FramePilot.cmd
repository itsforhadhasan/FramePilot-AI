@echo off
setlocal
cd /d "%~dp0"
set "NODE_OPTIONS="
set "NODE_PATH="
if exist "%ProgramFiles%\nodejs\node.exe" (
 "%ProgramFiles%\nodejs\node.exe" server.cjs
) else (
 node.exe server.cjs
)
if errorlevel 1 pause
