@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules" (
  echo Installing Nightstar dependencies...
  call npm install
  if errorlevel 1 goto :error
)
if not exist "node_modules\.bin\netlify.cmd" (
  echo Installing Netlify CLI...
  call npm install -D netlify-cli
  if errorlevel 1 goto :error
)
echo.
echo Starting Nightstar with Netlify Functions...
call npm run dev:netlify
goto :eof
:error
echo Setup failed. Check Node.js, npm and your internet connection.
pause
