"""FastAPI routes for gesture detection."""

from fastapi import APIRouter, HTTPException
from app.models.schemas import ProcessFrameRequest, ProcessFrameResponse
from app.services.gesture_service import GestureDetector

router = APIRouter(prefix="/api/gestures", tags=["gestures"])

# Global detector instance
detector = GestureDetector()


@router.post("/detect", response_model=ProcessFrameResponse)
async def detect_gesture(request: ProcessFrameRequest) -> ProcessFrameResponse:
    """
    Detect gesture from hand landmarks.
    
    Args:
        request: ProcessFrameRequest containing list of landmarks
        
    Returns:
        ProcessFrameResponse with detection result
    """
    try:
        # Update detector with new landmarks
        result = detector.update(request.landmarks)
        
        return ProcessFrameResponse(
            result=result,
            status="success"
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error detecting gesture: {str(e)}"
        )


@router.post("/reset")
async def reset_detector() -> dict:
    """Reset detector state and history."""
    detector.reset()
    return {"status": "success", "message": "Detector reset"}


@router.get("/health")
async def health_check() -> dict:
    """Health check endpoint."""
    return {
        "status": "healthy",
        "service": "gesture-detection-api",
        "version": "1.0.0"
    }
