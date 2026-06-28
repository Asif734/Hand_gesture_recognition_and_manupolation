@echo off
REM Start the FastAPI backend

echo Starting FastAPI backend on http://localhost:8000...
cd backend

REM Check if virtual environment exists
if not exist "venv" (
  echo Creating virtual environment...
  python -m venv venv
)

REM Activate virtual environment
call venv\Scripts\activate.bat

REM Install dependencies if needed
pip install -r requirements.txt

REM Start the backend
start python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

cd ..

echo Waiting for backend to start...
timeout /t 3

echo Starting React frontend on http://localhost:3000...
echo.
echo To stop the services, close both command windows
echo.

REM Install dependencies if needed
call npm install

REM Start the frontend
call npm run dev
