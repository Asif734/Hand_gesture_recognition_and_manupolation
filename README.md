<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# AirControl - Hand Gesture Detection Interface

Real-time hand gesture detection using MediaPipe with a Python FastAPI backend and React frontend.

## Architecture

- **Frontend**: React + TypeScript + Vite (webcam feed, UI)
- **Backend**: Python FastAPI (gesture detection using MediaPipe)
- **Real-time Communication**: REST API (HTTP/JSON)

## Prerequisites

- Node.js (for frontend)
- Python 3.11+ (for backend)

## Run Locally

### 1. Start the FastAPI Backend

```bash
# Navigate to backend directory
cd backend

# Create a virtual environment (if not already created)
python -m venv venv

# Activate the virtual environment
# On macOS/Linux:
source venv/bin/activate
# On Windows:
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run the backend server (runs on http://localhost:8000)
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at:
- **API Docs**: http://localhost:8000/docs
- **Health Check**: http://localhost:8000/api/gestures/health

### 2. Start the React Frontend

In a new terminal:

```bash
# Install dependencies (if not already done)
npm install

# Run the development server (runs on http://localhost:3000)
npm run dev
```

The app will be available at `http://localhost:3000`

## Environment Configuration

Create a `.env.local` file in the root directory if you need to customize the backend URL:

```
VITE_API_URL=http://localhost:8000
```

## API Endpoints

### POST /api/gestures/detect
Detect gesture from hand landmarks.

**Request:**
```json
{
  "landmarks": [
    {"x": 0.5, "y": 0.5, "z": 0.0},
    ...
  ]
}
```

**Response:**
```json
{
  "result": {
    "gestureId": "MOVE_LEFT",
    "confidence": 0.85,
    "fingerStates": {
      "thumb": true,
      "index": false,
      "middle": false,
      "ring": false,
      "pinky": false
    },
    "pinchDistance": 0.25,
    "palmCenter": {"x": 0.5, "y": 0.5}
  },
  "status": "success"
}
```

### POST /api/gestures/reset
Reset detector state and history.

### GET /api/gestures/health
Health check endpoint.

## Supported Gestures

- **MOVE_LEFT** - Swipe left (change browser tab left)
- **MOVE_RIGHT** - Swipe right (change browser tab right)
- **MOVE_UP** - Move up / Scroll up
- **MOVE_DOWN** - Move down / Scroll down
- **DETECT_FACE** - Scan face biometrics
- **FOLLOW_OBJECT** - Kinetic drag gesture
- **STOP_CONTINUE** - Play/Pause slideshow
- **RETURN_MAIN** - Reset workspace
- **START_RECORD** - Start recording
- **PAUSE_VIDEO** - Pause recording
- **END_RECORD** - Save recording
- **ZOOM_IN** - Zoom in / Scale up
- **ZOOM_OUT** - Zoom out / Scale down

## Building for Production

**Frontend:**
```bash
npm run build
npm run preview
```

**Backend:**
```bash
cd backend
gunicorn app.main:app --workers 4 --worker-class uvicorn.workers.UvicornWorker
```
