#!/bin/bash
cd "$(dirname "$0")" || exit 1

echo "==================================================="
echo "  Botox Oahu AI Facial Analysis - Local Launcher"
echo "==================================================="
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed on this Mac."
  echo "Please download and install Node.js LTS from: https://nodejs.org"
  read -r -p "Press Enter to close..."
  exit 1
fi

if [ ! -f "node_modules/three/package.json" ]; then
  echo "Installing or updating dependencies..."
  npm install || {
    echo "Failed to install dependencies."
    read -r -p "Press Enter to close..."
    exit 1
  }
fi

echo "Starting local server on http://localhost:3000 ..."
echo "Keep this window open while using the app."
echo "Select 'LM Studio (Local / MedGemma)' under AI Engine in the browser."
echo ""

(sleep 3 && open "http://localhost:3000") >/dev/null 2>&1 &
npm run dev
