"""Main FastAPI application for hand gesture detection."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes import gestures as gesture_routes

app = FastAPI(
    title="Hand Gesture Detection API",
    description="Real-time hand gesture detection using MediaPipe",
    version="1.0.0"
)

# Enable CORS for frontend communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routes
app.include_router(gesture_routes.router)


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "message": "Hand Gesture Detection API",
        "docs": "/docs",
        "version": "1.0.0"
    }


@app.on_event("startup")
async def startup_event():
    """Initialize on startup."""
    print("🚀 Gesture Detection API started")


@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup on shutdown."""
    print("🛑 Gesture Detection API shutdown")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    )
