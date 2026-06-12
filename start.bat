@echo off
echo.
echo  =========================================
echo   SmartBin IoT System - Quick Start
echo  =========================================
echo.

REM Check Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed.
    echo Download from: https://nodejs.org
    pause
    exit /b 1
)

echo [OK] Node.js found: 
node --version

REM Install root dependencies (concurrently)
echo.
echo Installing root dependencies...
call npm install

REM Install backend dependencies
echo.
echo Installing backend dependencies...
call npm install --prefix backend

REM Install frontend dependencies  
echo.
echo Installing frontend dependencies...
call npm install --prefix frontend

REM Check if backend .env exists
if not exist "backend\.env" (
    echo.
    echo [WARNING] backend\.env not found - copying from example...
    copy "backend\.env.example" "backend\.env"
    echo.
    echo IMPORTANT: Edit backend\.env and set your:
    echo   - MONGO_URI
    echo   - JWT_SECRET
    echo   - MQTT_BROKER_URL
    echo.
    pause
)

REM Seed database
echo.
set /p seed="Seed the database with demo data? (y/n): "
if /i "%seed%"=="y" (
    echo Seeding database...
    call npm run seed
)

REM Start both servers
echo.
echo =========================================
echo  Starting Frontend + Backend together...
echo  Frontend : http://localhost:5173
echo  Backend  : http://localhost:5000
echo  Login    : admin (or admin@udom.ac.tz)
echo  Password : grp009
echo =========================================
echo.
call npm run dev
