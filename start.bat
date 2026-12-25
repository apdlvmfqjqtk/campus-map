@echo off
title Konyang University Campus Map
cd /d "%~dp0"
node server.js --open
if errorlevel 1 pause
