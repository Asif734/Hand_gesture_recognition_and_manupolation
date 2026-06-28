"""Gesture detection API routes."""

from fastapi import APIRouter, HTTPException, status

from app.models.schemas import ProcessFrameRequest, ProcessFrameResponse
from app.services.gesture_service import GestureDetector

router = APIRouter(prefix="/api/gestures", tags=["gestures"])

# Keep one detector instance alive so motion and hold gestures can use history.
detector = GestureDetector()


@router.post("/detect", response_model=ProcessFrameResponse)
async def detect_gesture(request: ProcessFrameRequest) -> ProcessFrameResponse:
    """Detect a gesture from one MediaPipe hand landmark frame."""
    if len(request.landmarks) != 21:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Expected exactly 21 hand landmarks.",
        )

    try:
        result = detector.update(request.landmarks)
    except IndexError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid hand landmark frame.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error detecting gesture: {exc}",
        ) from exc

    return ProcessFrameResponse(result=result, status="success")


@router.post("/reset")
async def reset_detector() -> dict[str, str]:
    """Reset detector history and hold timers."""
    detector.reset()
    return {"status": "success", "message": "Detector reset"}


@router.get("/health")
async def health_check() -> dict[str, str]:
    """Report API health."""
    return {
        "status": "healthy",
        "service": "gesture-detection-api",
        "version": "1.0.0",
    }
