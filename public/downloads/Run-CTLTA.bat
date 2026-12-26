@echo off
setlocal
echo CTLTA - Cubio Translation Layer to Android
echo Run this from the root folder of your Cubio repository.
echo.
if not exist "scripts\ctlta-build.mjs" (
  if exist "ctlta-build.mjs" (
    set "SCRIPT=ctlta-build.mjs"
  ) else (
    echo Could not find scripts\ctlta-build.mjs. Place this file in your Cubio project root.
    pause
    exit /b 1
  )
) else (
  set "SCRIPT=scripts\ctlta-build.mjs"
)
echo [1] Check local Android environment
echo [2] Build Debug APK (for direct install and downloads)
echo [3] Build Release AAB (for Google Play)
echo [4] Build BOTH (APK + AAB)
echo [5] Start local CTLTA bridge for /monitor (127.0.0.1:4177)
echo.
set /p CHOICE="Choose an option (1-5): "
if "%CHOICE%"=="1" node "%SCRIPT%" --check
if "%CHOICE%"=="2" node "%SCRIPT%" --format=apk --mode=debug
if "%CHOICE%"=="3" node "%SCRIPT%" --format=aab --mode=release
if "%CHOICE%"=="4" node "%SCRIPT%" --format=both --mode=release
if "%CHOICE%"=="5" node "%SCRIPT%" --serve
echo.
pause
