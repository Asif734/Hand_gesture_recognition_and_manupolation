#!/bin/bash

# Start the FastAPI backend
echo "Starting FastAPI backend on http://localhost:8000..."
cd backend

# Check if virtual environment exists
if [ ! -d "venv" ]; then
  echo "Creating virtual environment..."
  python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install dependencies if needed
pip install -r requirements.txt

# Start the backend
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

# Go back to root
cd ..

echo "Waiting for backend to start..."
sleep 3

echo "Starting React frontend on http://localhost:3000..."
echo "Backend is running with PID: $BACKEND_PID"
echo ""
echo "To stop the services, press Ctrl+C"
echo ""

# Install dependencies if needed
npm install

# Start the frontend
npm run dev

# Cleanup on exit
trap "kill $BACKEND_PID" EXIT
