@echo off
title PrintEase Server - Do Not Close
echo ==============================================
echo        PrintEase - Auto Print Server
echo ==============================================
echo.
echo Starting the print server. Keep this window open!
echo.
cd api
node print-server.js
pause
