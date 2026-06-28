"""Data models and schemas for the gesture detection API."""

from typing import Optional, List, Literal
from pydantic import BaseModel


class Landmark(BaseModel):
    """Hand landmark coordinates (x, y, z)."""
    x: float
    y: float
    z: float


class FingerStates(BaseModel):
    """Extension state of each finger."""
    thumb: bool
    index: bool
    middle: bool
    ring: bool
    pinky: bool


class DetectionResult(BaseModel):
    """Result of gesture detection from landmarks."""
    gestureId: Optional[str] = None
    confidence: float
    fingerStates: FingerStates
    pinchDistance: float
    palmCenter: dict  # {"x": float, "y": float}


class ProcessFrameRequest(BaseModel):
    """Request body for processing a frame."""
    landmarks: List[Landmark]


class ProcessFrameResponse(BaseModel):
    """Response body from frame processing."""
    result: DetectionResult
    status: str = "success"


# Gesture ID type
GestureId = Literal[
    "MOVE_LEFT",
    "MOVE_RIGHT",
    "MOVE_UP",
    "MOVE_DOWN",
    "DETECT_FACE",
    "FOLLOW_OBJECT",
    "STOP_CONTINUE",
    "RETURN_MAIN",
    "START_RECORD",
    "PAUSE_VIDEO",
    "END_RECORD",
    "ZOOM_IN",
    "ZOOM_OUT",
]
