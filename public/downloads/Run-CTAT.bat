@echo off
setlocal
echo CTAT - Cubio to Android Translation
echo Run this from the root folder of your Cubio repository.
echo.
if not exist "scripts\ctat-build.mjs" (
  if exist "ctat-build.mjs" (
    set "SCRIPT=ctat-build.mjs"
  ) else (
    echo Could not find scripts\ctat-build.mjs. Place this file in your Cubio project root.
    pause
    exit /b 1
  )
) else (
  set "SCRIPT=scripts\ctat-build.mjs"
)
echo [1] Check Android environment on this PC
echo [2] Build Debug APK
echo [3] Build Release AAB (Google Play)
echo [4] Build BOTH (APK + AAB)
echo [5] Start local CTAT bridge for /monitor (127.0.0.1:4177)
echo.
set /p CHOICE="Choose an option (1-5): "
if "%CHOICE%"=="1" node "%SCRIPT%" --check
if "%CHOICE%"=="2" node "%SCRIPT%" --format=apk --mode=debug
if "%CHOICE%"=="3" node "%SCRIPT%" --format=aab --mode=release
if "%CHOICE%"=="4" node "%SCRIPT%" --format=both --mode=release
if "%CHOICE%"=="5" node "%SCRIPT%" --serve
echo.
pause
