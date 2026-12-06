@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.14 or newer, then run this launcher again.
  pause
  exit /b 1
)
if not exist "node_modules\express\package.json" (
  call npm ci
  if errorlevel 1 (
    echo Dependency installation failed. Check the connection and README.md.
    pause
    exit /b 1
  )
)
if not exist "dist\index.html" (
  call npm run build
  if errorlevel 1 (
    echo Build failed. Read the error above and README.md.
    pause
    exit /b 1
  )
)
echo Open http://localhost:3410 in your browser.
echo Teacher username: teacher
echo Demonstration password: DailySteps2026!
echo Press Ctrl+C in this window to stop the application.
call npm start
pause
