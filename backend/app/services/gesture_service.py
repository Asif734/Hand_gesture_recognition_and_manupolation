"""Gesture detection service - ported from TypeScript MediaPipe implementation."""

import math
from typing import Optional, List, Dict, Tuple
from app.models.schemas import (
    Landmark,
    FingerStates,
    DetectionResult,
    GestureId,
)


def get_distance(p1: Landmark, p2: Landmark) -> float:
    """Compute Euclidean distance in 3D."""
    return math.sqrt(
        (p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2 + (p1.z - p2.z) ** 2
    )


def get_distance_2d(p1: Dict[str, float], p2: Dict[str, float]) -> float:
    """Compute Euclidean distance in 2D (X, Y)."""
    return math.sqrt((p1["x"] - p2["x"]) ** 2 + (p1["y"] - p2["y"]) ** 2)


def _sign(value: float) -> int:
    """Return the sign of a number as -1, 0, or 1."""
    if value > 0:
        return 1
    if value < 0:
        return -1
    return 0


class GestureDetector:
    """
    Detects hand gestures from MediaPipe landmarks.
    
    Landmark indices:
    - 0: Wrist
    - 1-4: Thumb (base to tip)
    - 5-8: Index finger
    - 9-12: Middle finger
    - 13-16: Ring finger
    - 17-20: Pinky finger
    """

    def __init__(self):
        """Initialize gesture detector with history tracking."""
        self.history: List[Dict] = []
        self.max_history_size = 30  # 1 second at 30fps
        self.last_triggered_gesture: Optional[Dict] = None
        self.trigger_cooldown = 1200  # ms between command gesture activations
        self.locked_command_gesture: Optional[GestureId] = None
        self.continuous_gestures = {"FOLLOW_OBJECT", "MOVE_UP", "MOVE_DOWN"}
        self.horizontal_swipes = {"MOVE_LEFT", "MOVE_RIGHT"}
        self.swipe_lock_gesture: Optional[GestureId] = None
        self.swipe_lock_until = 0.0
        self.same_swipe_cooldown = 450
        self.swipe_lock_duration = 900
        self.drag_lock_until = 0.0
        self.drag_release_grace = 550
        self.grab_armed_until = 0.0
        self.grab_arm_window = 1500
        self.is_grabbing = False
        self.gesture_session_started = False
        self.frames_without_gesture = 0
        self.session_clear_frame_count = 8
        self.last_frame_timestamp: Optional[float] = None
        self.new_hand_gap_ms = 700
        
        # Hold state tracking (in milliseconds)
        self.fist_hold_start_time: Optional[float] = None
        self.fist_drag_mode = False
        self.ok_hold_start_time: Optional[float] = None
        self.victory_hold_start_time: Optional[float] = None
        
        # Zoom tracking states
        self.is_pinching = False
        self.pinch_start_distance = 0.0
        self.pinch_distance_history: List[Dict] = []
        
        # Circle detection buffer
        self.index_tip_history: List[Dict] = []

    def update(self, landmarks: List[Landmark], timestamp: float = None) -> DetectionResult:
        """
        Process landmarks and detect gesture.
        
        Args:
            landmarks: List of 21 hand landmarks from MediaPipe
            timestamp: Current timestamp in milliseconds (auto-generated if None)
            
        Returns:
            DetectionResult containing detected gesture and metadata
        """
        if timestamp is None:
            import time
            timestamp = time.time() * 1000

        if (
            self.last_frame_timestamp is not None
            and timestamp - self.last_frame_timestamp > self.new_hand_gap_ms
        ):
            self.history.clear()
            self.index_tip_history.clear()
            self._clear_interaction_state()
        self.last_frame_timestamp = timestamp
        
        # Add to history
        self.history.append({"landmarks": landmarks, "timestamp": timestamp})
        if len(self.history) > self.max_history_size:
            self.history.pop(0)
        
        # Extract key landmarks
        wrist = landmarks[0]
        palm_center = landmarks[9]  # Middle finger MCP (palm center)
        
        # Hand size reference
        hand_size = get_distance(wrist, palm_center)
        
        # Finger tips and joints
        thumb_tip = landmarks[4]
        thumb_ip = landmarks[3]
        thumb_mcp = landmarks[2]
        
        index_tip = landmarks[8]
        index_pip = landmarks[6]
        index_mcp = landmarks[5]
        
        middle_tip = landmarks[12]
        middle_pip = landmarks[10]
        middle_mcp = landmarks[9]
        
        ring_tip = landmarks[16]
        ring_pip = landmarks[14]
        ring_mcp = landmarks[13]
        
        pinky_tip = landmarks[20]
        pinky_pip = landmarks[18]
        pinky_mcp = landmarks[17]
        
        # Record index tip history for circle detection
        self.index_tip_history.append({
            "x": index_tip.x,
            "y": index_tip.y,
            "t": timestamp
        })
        if len(self.index_tip_history) > 25:
            self.index_tip_history.pop(0)
        
        # Determine finger extension states using distance heuristics
        is_index_extended = (
            get_distance(wrist, index_tip) > get_distance(wrist, index_pip) * 1.06
            and get_distance(index_tip, index_mcp) > hand_size * 0.45
        )
        
        is_middle_extended = (
            get_distance(wrist, middle_tip) > get_distance(wrist, middle_pip) * 1.06
            and get_distance(middle_tip, middle_mcp) > hand_size * 0.45
        )
        
        is_ring_extended = (
            get_distance(wrist, ring_tip) > get_distance(wrist, ring_pip) * 1.06
            and get_distance(ring_tip, ring_mcp) > hand_size * 0.45
        )
        
        is_pinky_extended = (
            get_distance(wrist, pinky_tip) > get_distance(wrist, pinky_pip) * 1.06
            and get_distance(pinky_tip, pinky_mcp) > hand_size * 0.35
        )
        
        is_thumb_extended = (
            get_distance(palm_center, thumb_tip)
            > get_distance(palm_center, thumb_mcp) * 1.15
        )
        
        finger_states = FingerStates(
            thumb=is_thumb_extended,
            index=is_index_extended,
            middle=is_middle_extended,
            ring=is_ring_extended,
            pinky=is_pinky_extended,
        )
        
        pinch_distance = get_distance(thumb_tip, index_tip) / hand_size
        
        # Gesture classification
        detected_gesture: Optional[GestureId] = None
        confidence = 0.85
        
        # Hand posture classification
        is_fist = (
            not is_index_extended
            and not is_middle_extended
            and not is_ring_extended
            and not is_pinky_extended
        )
        
        is_open_hand = (
            is_index_extended
            and is_middle_extended
            and is_ring_extended
            and is_pinky_extended
            and is_thumb_extended
        )
        if is_open_hand:
            self.grab_armed_until = timestamp + self.grab_arm_window
            self.is_grabbing = False
        
        is_index_pointing = (
            is_index_extended
            and not is_middle_extended
            and not is_ring_extended
            and not is_pinky_extended
        )
        
        is_thumbs_up = (
            is_thumb_extended
            and not is_index_extended
            and not is_middle_extended
            and not is_ring_extended
            and not is_pinky_extended
        )
        
        is_call_sign = (
            is_thumb_extended
            and not is_index_extended
            and not is_middle_extended
            and not is_ring_extended
            and is_pinky_extended
        )
        
        is_ok_sign = (
            pinch_distance < 0.35
            and is_middle_extended
            and is_ring_extended
            and is_pinky_extended
        )
        
        is_victory_sign = (
            is_index_extended
            and is_middle_extended
            and not is_ring_extended
            and not is_pinky_extended
        )
        
        # OK hold detection (Start Record)
        if is_ok_sign:
            if self.ok_hold_start_time is None:
                self.ok_hold_start_time = timestamp
            if timestamp - self.ok_hold_start_time > 1000:
                detected_gesture = "START_RECORD"
                confidence = 0.95
        else:
            self.ok_hold_start_time = None
        
        # Fist hold detection (grab only after open palm, otherwise pause only)
        if is_fist:
            if self.fist_hold_start_time is None:
                self.fist_hold_start_time = timestamp
            fist_hold_duration = timestamp - self.fist_hold_start_time
            is_stationary_fist = self._is_palm_stationary()
            if not is_stationary_fist:
                self.fist_drag_mode = True

            can_grab = self.is_grabbing or timestamp <= self.grab_armed_until
            if can_grab:
                self.is_grabbing = True
                self.drag_lock_until = timestamp + self.drag_release_grace
                detected_gesture = "FOLLOW_OBJECT"
                confidence = 0.88
            elif (
                fist_hold_duration > 1400
                and is_stationary_fist
                and not self.fist_drag_mode
            ):
                detected_gesture = "PAUSE_VIDEO"
                confidence = 0.95
        else:
            self.fist_hold_start_time = None
            self.fist_drag_mode = False
            if timestamp > self.drag_lock_until:
                self.is_grabbing = False
        
        # Victory hold detection (End Record)
        if is_victory_sign:
            if self.victory_hold_start_time is None:
                self.victory_hold_start_time = timestamp
            if timestamp - self.victory_hold_start_time > 2000:
                detected_gesture = "END_RECORD"
                confidence = 0.98
        else:
            self.victory_hold_start_time = None
        
        # Thumbs up detection (Stop & Continue)
        if is_thumbs_up:
            if thumb_tip.y < palm_center.y:
                detected_gesture = "STOP_CONTINUE"
                confidence = 0.9
        
        # Call sign detection (Detect Face)
        if is_call_sign and detected_gesture is None:
            detected_gesture = "DETECT_FACE"
            confidence = 0.9

        # Zoom gestures use thumb/index pinch distance over several frames.
        if detected_gesture is None:
            detected_gesture, confidence = self._detect_zoom_gesture(
                pinch_distance,
                is_thumb_extended,
                is_index_extended,
                is_middle_extended,
                is_ring_extended,
                timestamp,
            )

        # Directional gestures must win before reset fallback.
        is_tracking_zoom = len(self.pinch_distance_history) > 0
        if (
            len(self.history) >= 5
            and detected_gesture is None
            and not is_tracking_zoom
            and not is_fist
        ):
            detected_gesture, confidence = self._detect_motion_gestures(
                self.history
            )

        # Reset requires a deliberate index-finger circle, not a plain point.
        if (
            is_index_pointing
            and detected_gesture is None
            and not is_tracking_zoom
            and self._detect_index_circle()
        ):
            detected_gesture = "RETURN_MAIN"
            confidence = 0.92

        # Open palm arms kinetic drag; reset stays an explicit pointing gesture.
        
        palm_center_dict = {"x": palm_center.x, "y": palm_center.y}
        detected_gesture, confidence = self._apply_gesture_gate(
            detected_gesture,
            confidence,
            timestamp,
        )
        
        return DetectionResult(
            gestureId=detected_gesture,
            confidence=confidence,
            fingerStates=finger_states,
            pinchDistance=pinch_distance,
            palmCenter=palm_center_dict,
        )
    
    def _detect_motion_gestures(
        self, history: List[Dict]
    ) -> Tuple[Optional[GestureId], float]:
        """
        Detect directional gestures (swipe, scroll) from hand motion.
        
        Args:
            history: List of recent landmark frames
            
        Returns:
            Tuple of (gesture_id, confidence)
        """
        if len(history) < 5:
            return None, 0.0
        
        # Compare palm centers across frames
        current_palm = {"x": history[-1]["landmarks"][9].x, "y": history[-1]["landmarks"][9].y}
        prev_palm = {"x": history[-5]["landmarks"][9].x, "y": history[-5]["landmarks"][9].y}
        
        dx = current_palm["x"] - prev_palm["x"]
        dy = current_palm["y"] - prev_palm["y"]
        
        motion_magnitude = math.sqrt(dx**2 + dy**2)
        
        # Minimum motion threshold
        if motion_magnitude < 0.05:
            return None, 0.0
        
        # Determine primary direction
        if abs(dx) > abs(dy):
            # Horizontal motion
            if abs(dx) < 0.10:
                return None, 0.0
            if dx > 0:
                self.history.clear()
                return "MOVE_RIGHT", 0.86
            else:
                self.history.clear()
                return "MOVE_LEFT", 0.86
        else:
            # Vertical motion
            if abs(dy) < 0.04:
                return None, 0.0
            if dy > 0:
                return "MOVE_DOWN", 0.82
            else:
                return "MOVE_UP", 0.82
        
        return None, 0.0

    def _detect_zoom_gesture(
        self,
        pinch_distance: float,
        is_thumb_extended: bool,
        is_index_extended: bool,
        is_middle_extended: bool,
        is_ring_extended: bool,
        timestamp: float,
    ) -> Tuple[Optional[GestureId], float]:
        """
        Detect zoom by watching thumb/index distance open or close over time.

        Zoom requires a deliberate two-finger pinch posture:
        - close thumb/index tips, then spread them apart for zoom in
        - spread thumb/index tips, then pinch them together for zoom out
        """
        close_threshold = 0.42
        open_threshold = 0.56
        minimum_delta = 0.16
        is_zoom_posture = (
            is_index_extended
            and (
                is_thumb_extended
                or pinch_distance <= close_threshold
                or len(self.pinch_distance_history) > 0
            )
            and not is_middle_extended
            and not is_ring_extended
        )
        if not is_zoom_posture:
            self.pinch_distance_history.clear()
            return None, 0.0

        self.pinch_distance_history.append({"val": pinch_distance, "t": timestamp})
        if len(self.pinch_distance_history) > 12:
            self.pinch_distance_history.pop(0)

        if len(self.pinch_distance_history) < 5:
            return None, 0.0

        oldest = self.pinch_distance_history[0]
        latest = self.pinch_distance_history[-1]
        elapsed = max(latest["t"] - oldest["t"], 1)
        delta = latest["val"] - oldest["val"]

        if elapsed > 700:
            self.pinch_distance_history.pop(0)
            return None, 0.0

        started_close = oldest["val"] <= close_threshold
        ended_open = latest["val"] >= open_threshold
        started_open = oldest["val"] >= open_threshold
        ended_close = latest["val"] <= close_threshold

        if started_close and ended_open and delta >= minimum_delta:
            self.pinch_distance_history.clear()
            return "ZOOM_IN", 0.95

        if started_open and ended_close and delta <= -minimum_delta:
            self.pinch_distance_history.clear()
            return "ZOOM_OUT", 0.95

        return None, 0.0

    def _detect_index_circle(self) -> bool:
        """Detect a compact circular motion from the index fingertip."""
        if len(self.index_tip_history) < 15:
            return False

        xs = [point["x"] for point in self.index_tip_history]
        ys = [point["y"] for point in self.index_tip_history]
        dx = max(xs) - min(xs)
        dy = max(ys) - min(ys)

        if not (0.04 < dx < 0.20 and 0.04 < dy < 0.20):
            return False

        aspect_ratio = dx / dy if dy else 0.0
        if not (0.6 < aspect_ratio < 1.6):
            return False

        x_changes = 0
        y_changes = 0
        for index in range(1, len(self.index_tip_history) - 1):
            prev_dx = (
                self.index_tip_history[index]["x"]
                - self.index_tip_history[index - 1]["x"]
            )
            next_dx = (
                self.index_tip_history[index + 1]["x"]
                - self.index_tip_history[index]["x"]
            )
            if _sign(prev_dx) != _sign(next_dx) and abs(prev_dx) > 0.002:
                x_changes += 1

            prev_dy = (
                self.index_tip_history[index]["y"]
                - self.index_tip_history[index - 1]["y"]
            )
            next_dy = (
                self.index_tip_history[index + 1]["y"]
                - self.index_tip_history[index]["y"]
            )
            if _sign(prev_dy) != _sign(next_dy) and abs(prev_dy) > 0.002:
                y_changes += 1

        if x_changes >= 1 and y_changes >= 1:
            self.index_tip_history.clear()
            return True

        return False

    def _is_palm_stationary(self) -> bool:
        """Return True when recent palm movement is small enough for hold commands."""
        if len(self.history) < 6:
            return True

        current = self.history[-1]["landmarks"][9]
        previous = self.history[-6]["landmarks"][9]
        motion = math.sqrt(
            (current.x - previous.x) ** 2 + (current.y - previous.y) ** 2
        )

        return motion < 0.025

    def _apply_gesture_gate(
        self,
        gesture_id: Optional[GestureId],
        confidence: float,
        timestamp: float,
    ) -> Tuple[Optional[GestureId], float]:
        """
        Throttle command gestures so one posture does not fire every frame.

        Continuous gestures are allowed through because drag and scroll need
        frame-by-frame responsiveness. Command gestures fire once, then require
        either a posture release or the configured cooldown.
        """
        if gesture_id is None:
            self.frames_without_gesture += 1
            if self.frames_without_gesture >= self.session_clear_frame_count:
                self.gesture_session_started = False
            self.locked_command_gesture = None
            return None, confidence

        if (
            self.swipe_lock_gesture is not None
            and timestamp < self.swipe_lock_until
            and gesture_id != self.swipe_lock_gesture
        ):
            return None, 0.0

        if gesture_id == "RETURN_MAIN" and self.gesture_session_started:
            return None, 0.0

        if gesture_id in self.continuous_gestures:
            if gesture_id == "FOLLOW_OBJECT":
                self.drag_lock_until = timestamp + self.drag_release_grace
            self.gesture_session_started = True
            self.frames_without_gesture = 0
            self.locked_command_gesture = None
            return gesture_id, confidence

        if gesture_id in self.horizontal_swipes:
            if timestamp < self.drag_lock_until:
                return None, 0.0

            if (
                self.last_triggered_gesture is not None
                and self.last_triggered_gesture["id"] == gesture_id
                and timestamp - self.last_triggered_gesture["time"] < self.same_swipe_cooldown
            ):
                return None, 0.0

            self.last_triggered_gesture = {"id": gesture_id, "time": timestamp}
            self.swipe_lock_gesture = gesture_id
            self.swipe_lock_until = timestamp + self.swipe_lock_duration
            self.locked_command_gesture = None
            self.gesture_session_started = True
            self.frames_without_gesture = 0
            return gesture_id, confidence

        if self.locked_command_gesture == gesture_id:
            return None, 0.0

        if self.last_triggered_gesture is not None:
            elapsed = timestamp - self.last_triggered_gesture["time"]
            if elapsed < self.trigger_cooldown:
                return None, 0.0

        self.last_triggered_gesture = {"id": gesture_id, "time": timestamp}
        self.locked_command_gesture = gesture_id
        self.gesture_session_started = True
        self.frames_without_gesture = 0
        return gesture_id, confidence
    
    def detect_face(self) -> bool:
        """
        Detect face scan gesture (placeholder for integration with face detection).
        
        Returns:
            True if face detection is triggered
        """
        return False

    def _clear_interaction_state(self) -> None:
        """Clear gesture gates and timers without changing detector settings."""
        self.fist_hold_start_time = None
        self.fist_drag_mode = False
        self.ok_hold_start_time = None
        self.victory_hold_start_time = None
        self.is_pinching = False
        self.locked_command_gesture = None
        self.last_triggered_gesture = None
        self.swipe_lock_gesture = None
        self.swipe_lock_until = 0.0
        self.drag_lock_until = 0.0
        self.grab_armed_until = 0.0
        self.is_grabbing = False
        self.gesture_session_started = False
        self.frames_without_gesture = 0
    
    def reset(self) -> None:
        """Reset detector state (clear history and timers)."""
        self.history.clear()
        self.index_tip_history.clear()
        self.pinch_distance_history.clear()
        self.last_frame_timestamp = None
        self._clear_interaction_state()
