#!/bin/bash
echo ""
echo "========================================="
echo "  SmartBin IoT System - Quick Start"
echo "========================================="
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js is not installed."
    echo "Download from: https://nodejs.org"
    exit 1
fi

echo "[OK] Node.js: $(node --version)"

# Install dependencies
echo ""
echo "Installing all dependencies..."
npm install
npm run install:all

# Check .env
if [ ! -f "backend/.env" ]; then
    echo ""
    echo "[WARNING] backend/.env not found - copying from example..."
    cp backend/.env.example backend/.env
    echo ""
    echo "IMPORTANT: Edit backend/.env with your settings before continuing."
    echo "Press Enter when ready..."
    read
fi

# Seed option
echo ""
read -p "Seed database with demo data? (y/n): " seed
if [ "$seed" = "y" ] || [ "$seed" = "Y" ]; then
    echo "Seeding..."
    npm run seed
fi

# Start
echo ""
echo "========================================="
echo "  Starting Frontend + Backend..."
echo "  Frontend : http://localhost:5173"
echo "  Backend  : http://localhost:5000/api"
echo "  Login    : admin (or admin@udom.ac.tz)"
echo "  Password : grp009"
echo "========================================="
echo ""
npm run dev
