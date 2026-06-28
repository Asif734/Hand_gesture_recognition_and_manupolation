# AirControl - Setup & Development Guide

## Project Structure

```
hand_gesture_detection/
├── backend/                      # Python FastAPI backend
│   ├── app/
│   │   ├── main.py              # FastAPI app initialization
│   │   ├── models/              # Data schemas (Pydantic models)
│   │   ├── services/            # Business logic (GestureDetector)
│   │   └── routes/              # API endpoints
│   ├── requirements.txt          # Python dependencies
│   ├── .env                      # Backend environment variables
│   └── venv/                     # Python virtual environment
├── src/                          # React TypeScript frontend
│   ├── components/              # React components
│   ├── utils/                   # Frontend utilities
│   └── App.tsx                  # Main app component
├── .env.local                   # Frontend environment variables
└── README.md                    # Project documentation
```

## Quick Start

### Option 1: Run Both Services with Script

```bash
chmod +x start.sh
./start.sh
```

This will:
1. Create and activate Python virtual environment
2. Install backend dependencies
3. Start FastAPI backend on http://localhost:8000
4. Install frontend dependencies (npm)
5. Start React dev server on http://localhost:3000

### Option 2: Run Services Separately

#### Terminal 1 - Start Backend

```bash
cd backend
source venv/bin/activate    # macOS/Linux
# venv\Scripts\activate      # Windows

pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

Backend will run on: **http://localhost:8000**

API Documentation: **http://localhost:8000/docs**

#### Terminal 2 - Start Frontend

```bash
npm install
npm run dev
```

Frontend will run on: **http://localhost:3000**

## Architecture

### Backend (Python FastAPI)

**File: `backend/app/main.py`**
- FastAPI application instance
- CORS middleware configuration
- Routes registration
- Startup/shutdown events

**File: `backend/app/models/schemas.py`**
- Pydantic models for request/response validation
- Landmark, FingerStates, DetectionResult, ProcessFrameRequest, ProcessFrameResponse

**File: `backend/app/services/gesture_service.py`**
- GestureDetector class (core gesture recognition logic)
- Landmark distance calculation utilities
- Gesture classification algorithm
- History tracking and state management

**File: `backend/app/routes/gestures.py`**
- POST /api/gestures/detect - Process landmarks and return gesture
- POST /api/gestures/reset - Reset detector state
- GET /api/gestures/health - Health check

### Frontend (React TypeScript)

**File: `src/App.tsx`**
- Main application component
- State management for settings, active gestures, logs
- Keyboard shortcuts (Escape, Space, C)
- Audio feedback generation
- Gesture action execution

**File: `src/components/WebcamFeed.tsx`**
- MediaPipe integration
- Camera stream setup
- Real-time hand tracking
- Landmark visualization
- API calls to backend gesture detection

**File: `src/components/VirtualBrowser.tsx`**
- Virtual browser UI with tabs
- Tab navigation (MOVE_LEFT, MOVE_RIGHT)
- Scroll interaction (MOVE_UP, MOVE_DOWN)
- Recording feature
- Gesture simulation

**File: `src/utils/gestureDetector.ts`**
- **NOTE: This file is deprecated** - logic moved to Python backend
- Kept for reference only

## Data Flow

```
1. Camera Feed (Browser)
   ↓
2. MediaPipe (JavaScript - Browser)
   ↓
3. Extract Landmarks (21 hand points)
   ↓
4. Send to Backend API (POST /api/gestures/detect)
   ↓
5. Python GestureDetector processes landmarks
   ↓
6. Returns DetectionResult (gesture, confidence, finger states, palm center)
   ↓
7. Update UI and execute gesture actions
   ↓
8. Render visualization and play feedback sounds
```

## Key Components

### Gesture Detection Algorithm

**Hand Landmarks (21 points per hand):**
- 0: Wrist
- 1-4: Thumb (base to tip)
- 5-8: Index finger
- 9-12: Middle finger (9 = palm center)
- 13-16: Ring finger
- 17-20: Pinky finger

**Gesture Classification:**
1. Calculate finger extension states using distance heuristics
2. Detect hand postures (fist, open hand, peace sign, OK sign, etc.)
3. Track hold durations for multi-step gestures (1-2 second holds)
4. Analyze motion history for directional gestures (swipe, scroll)
5. Return gesture ID and confidence score

### API Response Format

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

## Development Workflow

### Adding a New Gesture

1. **Update gesture types** in `backend/app/models/schemas.py`:
   ```python
   GestureId = Literal[
       "EXISTING_GESTURE",
       "NEW_GESTURE",  # Add here
   ]
   ```

2. **Implement detection logic** in `backend/app/services/gesture_service.py`:
   ```python
   def update(self, landmarks):
       # ... existing code ...
       
       is_new_gesture = # your detection logic
       
       if is_new_gesture:
           detected_gesture = "NEW_GESTURE"
           confidence = 0.90
   ```

3. **Add gesture name and action** in `src/App.tsx`:
   ```typescript
   const GESTURE_NAMES: Record<GestureId, string> = {
       "NEW_GESTURE": "Your Gesture Name",
   };
   
   const GESTURE_ACTIONS: Record<GestureId, string> = {
       "NEW_GESTURE": "Action description here",
   };
   ```

4. **Test** by running both services and triggering the gesture with your hand

### Debugging

**Backend Debugging:**
- FastAPI Docs: http://localhost:8000/docs (interactive API testing)
- Check terminal output for error messages
- Add print statements in `gesture_service.py`

**Frontend Debugging:**
- Browser DevTools (F12) for console errors
- Check WebcamFeed component for MediaPipe issues
- Test API connectivity with curl:
  ```bash
  curl -X POST http://localhost:8000/api/gestures/detect \
    -H "Content-Type: application/json" \
    -d '{"landmarks": [...]}'
  ```

## Performance Optimization

### Backend
- **Vectorization**: Consider using NumPy for landmark calculations
- **Caching**: Cache hand size calculations
- **Threading**: Use async processing for multiple concurrent requests
- **GPU**: Enable CUDA for MediaPipe Python (if NVIDIA GPU available)

### Frontend
- **Throttling**: Limit API calls to ~30 FPS instead of sending every frame
- **WebWorkers**: Move MediaPipe processing to web worker
- **Memoization**: Cache calculations in React components

## Deployment

### Docker (Backend)

Create `backend/Dockerfile`:
```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Build and run:
```bash
docker build -t gesture-detector backend/
docker run -p 8000:8000 gesture-detector
```

### Production (Backend)

Use Gunicorn with Uvicorn workers:
```bash
pip install gunicorn
gunicorn app.main:app --workers 4 --worker-class uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

### Production (Frontend)

Build and deploy:
```bash
npm run build
# Deploy dist/ folder to your hosting (Netlify, Vercel, AWS S3, etc.)
# Update VITE_API_URL to production backend URL
```

## Troubleshooting

### Backend won't start
- Check Python version: `python --version` (should be 3.11+)
- Verify all dependencies: `pip install -r requirements.txt`
- Check port 8000 is not in use: `lsof -i :8000`

### Frontend can't reach backend
- Verify backend is running: `curl http://localhost:8000/api/gestures/health`
- Check `.env.local` has correct `VITE_API_URL`
- Check CORS headers in FastAPI response
- Browser console may show CORS errors

### Camera permission denied
- Allow camera access when browser asks
- Check browser privacy settings
- Make sure using HTTPS (or localhost for development)

### Poor gesture recognition
- Ensure good lighting
- Keep hand in front of camera
- Reduce background clutter
- Adjust `minConfidence` setting (lower = more sensitive but less accurate)

## Additional Resources

- **MediaPipe Hands**: https://google.github.io/mediapipe/solutions/hands.html
- **FastAPI Documentation**: https://fastapi.tiangolo.com/
- **React Documentation**: https://react.dev/
- **Pydantic Documentation**: https://docs.pydantic.dev/

## License

This project is licensed under the Apache 2.0 License.
