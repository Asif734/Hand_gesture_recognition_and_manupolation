/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GestureId, Landmark } from "../types";

export interface FingerStates {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}

export interface DetectionResult {
  gestureId: GestureId | null;
  confidence: number;
  fingerStates: FingerStates;
  pinchDistance: number;
  palmCenter: { x: number; y: number };
}

// Helper to compute Euclidean distance in 3D
export function getDistance(p1: Landmark, p2: Landmark): number {
  return Math.sqrt(
    Math.pow(p1.x - p2.x, 2) +
    Math.pow(p1.y - p2.y, 2) +
    Math.pow(p1.z - p2.z, 2)
  );
}

// Helper to compute Euclidean distance in 2D (X, Y)
export function getDistance2D(p1: { x: number; y: number }, p2: { x: number; y: number }): number {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

export class GestureDetector {
  private history: { landmarks: Landmark[]; timestamp: number }[] = [];
  private maxHistorySize = 30; // 1 second at 30fps
  private lastTriggeredGesture: { id: GestureId; time: number } | null = null;
  private triggerCooldown = 800; // Cooldown between gesture activations in ms
  private fistHoldStartTime: number | null = null;
  private okHoldStartTime: number | null = null;
  private victoryHoldStartTime: number | null = null;

  // Zoom tracking states
  private isPinching = false;
  private pinchStartDistance = 0;
  private pinchDistanceHistory: { val: number; t: number }[] = [];

  // Circle detection buffer
  private indexTipHistory: { x: number; y: number; t: number }[] = [];

  public update(landmarks: Landmark[]): DetectionResult {
    const now = Date.now();
    this.history.push({ landmarks, timestamp: now });
    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
    }

    // 1. Calculate base finger extension states
    // Landmark 0 is wrist, 9 is middle finger MCP (approx center of palm)
    const wrist = landmarks[0];
    const palmCenter = landmarks[9];

    // Distance threshold helper (scaled by hand size)
    const handSize = getDistance(wrist, palmCenter);

    // Finger tips: Thumb(4), Index(8), Middle(12), Ring(16), Pinky(20)
    // Knuckles / joints for comparison
    const thumbTip = landmarks[4];
    const thumbIP = landmarks[3];
    const thumbMCP = landmarks[2];

    const indexTip = landmarks[8];
    const indexPIP = landmarks[6];
    const indexMCP = landmarks[5];

    const middleTip = landmarks[12];
    const middlePIP = landmarks[10];
    const middleMCP = landmarks[9];

    const ringTip = landmarks[16];
    const ringPIP = landmarks[14];
    const ringMCP = landmarks[13];

    const pinkyTip = landmarks[20];
    const pinkyPIP = landmarks[18];
    const pinkyMCP = landmarks[17];

    // Record index tip history for circle detection
    this.indexTipHistory.push({ x: indexTip.x, y: indexTip.y, t: now });
    if (this.indexTipHistory.length > 25) {
      this.indexTipHistory.shift();
    }

    // Heuristics for finger extension (orientation independent using distances relative to wrist/palm center and handSize)
    // To be extended, a finger must be extended away from its base knuckle (MCP) and also further from the wrist than its joint.
    const isIndexExtended = 
      getDistance(wrist, indexTip) > getDistance(wrist, indexPIP) * 1.06 &&
      getDistance(indexTip, indexMCP) > handSize * 0.45;

    const isMiddleExtended = 
      getDistance(wrist, middleTip) > getDistance(wrist, middlePIP) * 1.06 &&
      getDistance(middleTip, middleMCP) > handSize * 0.45;

    const isRingExtended = 
      getDistance(wrist, ringTip) > getDistance(wrist, ringPIP) * 1.06 &&
      getDistance(ringTip, ringMCP) > handSize * 0.45;

    const isPinkyExtended = 
      getDistance(wrist, pinkyTip) > getDistance(wrist, pinkyPIP) * 1.06 &&
      getDistance(pinkyTip, pinkyMCP) > handSize * 0.35; // Pinky is slightly shorter

    // Thumb: Compare distance from thumb tip to pinky MCP to index MCP
    // Or simpler: distance from wrist or palmCenter
    const isThumbExtended = getDistance(palmCenter, thumbTip) > getDistance(palmCenter, thumbMCP) * 1.15;

    const fingerStates: FingerStates = {
      thumb: isThumbExtended,
      index: isIndexExtended,
      middle: isMiddleExtended,
      ring: isRingExtended,
      pinky: isPinkyExtended,
    };

    const pinchDistance = getDistance(thumbTip, indexTip) / handSize; // Normalized by hand size

    // Core variables for gesture classification
    let detectedGesture: GestureId | null = null;
    let confidence = 0.85;

    // 2. Gesture Classification Logic

    // --- Fist Gestures (Fist = all fingers folded) ---
    const isFist = !isIndexExtended && !isMiddleExtended && !isRingExtended && !isPinkyExtended;

    // --- Open Hand (All fingers extended) ---
    const isOpenHand = isIndexExtended && isMiddleExtended && isRingExtended && isPinkyExtended && isThumbExtended;

    // --- Index Pointing (Only index extended) ---
    const isIndexPointing = isIndexExtended && !isMiddleExtended && !isRingExtended && !isPinkyExtended;

    // --- Thumbs Up (Only thumb extended, pointing upward) ---
    const isThumbsUpGesture = isThumbExtended && !isIndexExtended && !isMiddleExtended && !isRingExtended && !isPinkyExtended;

    // --- Call Sign / Shaka (Thumb and pinky extended, others folded) ---
    const isCallSign = isThumbExtended && !isIndexExtended && !isMiddleExtended && !isRingExtended && isPinkyExtended;

    // --- OK Sign (Thumb and Index touching, others extended) ---
    const isOKSign = pinchDistance < 0.35 && isMiddleExtended && isRingExtended && isPinkyExtended;

    // --- Victory Sign (Index & Middle extended, others folded) ---
    const isVictorySign = isIndexExtended && isMiddleExtended && !isRingExtended && !isPinkyExtended;

    // Check for "OK hold" (Start Record Video - hold 1s)
    if (isOKSign) {
      if (!this.okHoldStartTime) this.okHoldStartTime = now;
      if (now - this.okHoldStartTime > 1000) {
        detectedGesture = "START_RECORD";
        confidence = 0.95;
      }
    } else {
      this.okHoldStartTime = null;
    }

    // Check for "Fist hold" (Pause Video - hold 1s)
    if (isFist) {
      if (!this.fistHoldStartTime) this.fistHoldStartTime = now;
      if (now - this.fistHoldStartTime > 1000) {
        detectedGesture = "PAUSE_VIDEO";
        confidence = 0.95;
      } else {
        // Immediate Fist is "FOLLOW_OBJECT" (drag gesture)
        detectedGesture = "FOLLOW_OBJECT";
        confidence = 0.85;
      }
    } else {
      this.fistHoldStartTime = null;
    }

    // Check for "Victory hold" (End Record Video - hold 2s)
    if (isVictorySign) {
      if (!this.victoryHoldStartTime) this.victoryHoldStartTime = now;
      if (now - this.victoryHoldStartTime > 2000) {
        detectedGesture = "END_RECORD";
        confidence = 0.98;
      }
    } else {
      this.victoryHoldStartTime = null;
    }

    // Check for "Thumbs up hold" (Stop & Continue - hold 1s)
    if (isThumbsUpGesture) {
      // Check if thumb tip is above wrist
      if (thumbTip.y < palmCenter.y) {
        detectedGesture = "STOP_CONTINUE";
        confidence = 0.9;
      }
    }

    // Check for "Call Sign" (Detect my face)
    if (isCallSign) {
      detectedGesture = "DETECT_FACE";
      confidence = 0.9;
    }

    // Check for "Return to main position" (Index finger circle rotation)
    if (isIndexPointing && this.detectIndexCircle()) {
      detectedGesture = "RETURN_MAIN";
      confidence = 0.92;
    }

    // If no static holding gesture is triggered, look for Swipes and Zooms
    if (!detectedGesture) {
      // Check for ZOOM gestures
      if (isIndexExtended && isThumbExtended && !isMiddleExtended && !isRingExtended) {
        this.pinchDistanceHistory.push({ val: pinchDistance, t: now });
        if (this.pinchDistanceHistory.length > 12) {
          this.pinchDistanceHistory.shift();
        }

        if (this.pinchDistanceHistory.length >= 5) {
          const oldest = this.pinchDistanceHistory[0];
          const latest = this.pinchDistanceHistory[this.pinchDistanceHistory.length - 1];
          const delta = latest.val - oldest.val;

          // If distance increased significantly (spreading fingers apart), it's a ZOOM_IN
          if (delta > 0.18) {
            detectedGesture = "ZOOM_IN";
            confidence = 0.95;
            this.pinchDistanceHistory = []; // Reset history to avoid double triggers
          } 
          // If distance decreased significantly (pinching fingers together), it's a ZOOM_OUT
          else if (delta < -0.18) {
            detectedGesture = "ZOOM_OUT";
            confidence = 0.95;
            this.pinchDistanceHistory = []; // Reset history to avoid double triggers
          }
        }
      } else {
        this.pinchDistanceHistory = [];
      }

      // Check for SWIPES (Dynamic movements of open hand or pointing index)
      if (isOpenHand || isIndexPointing) {
        const swipe = this.detectSwipe(palmCenter);
        if (swipe) {
          detectedGesture = swipe;
          confidence = 0.88;
        }
      }
    }

    // Pointing Up/Down (if no swipe detected, we fallback to pointing up/down for Move Up / Move Down)
    if (!detectedGesture && isIndexPointing) {
      // Normalized by hand size to be extremely robust regardless of camera distance
      const dy = (indexMCP.y - indexTip.y) / handSize;
      if (dy > 0.5) {
        detectedGesture = "MOVE_UP";
        confidence = 0.85;
      }
      else if (dy < -0.3) {
        detectedGesture = "MOVE_DOWN";
        confidence = 0.85;
      }
    }

    // Apply cooldown to avoid rapid double-triggering of single actions
    if (detectedGesture) {
      const isHoldGesture = ["FOLLOW_OBJECT", "PAUSE_VIDEO", "START_RECORD", "END_RECORD"].includes(detectedGesture);
      if (!isHoldGesture) {
        if (
          this.lastTriggeredGesture &&
          this.lastTriggeredGesture.id === detectedGesture &&
          now - this.lastTriggeredGesture.time < this.triggerCooldown
        ) {
          // In cooldown, ignore the transition trigger unless it's a hold action
          detectedGesture = null;
        } else {
          this.lastTriggeredGesture = { id: detectedGesture, time: now };
        }
      }
    }

    return {
      gestureId: detectedGesture,
      confidence,
      fingerStates,
      pinchDistance,
      palmCenter: { x: palmCenter.x, y: palmCenter.y },
    };
  }

  // Detect circular motions of the index finger
  private detectIndexCircle(): boolean {
    if (this.indexTipHistory.length < 15) return false;

    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    this.indexTipHistory.forEach((pt) => {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    });

    const dx = maxX - minX;
    const dy = maxY - minY;

    // Check if the range of motion is large enough but not a giant swipe, and resembles a square/circular bounding box
    if (dx > 0.04 && dx < 0.2 && dy > 0.04 && dy < 0.2) {
      const aspectRatio = dx / dy;
      if (aspectRatio > 0.6 && aspectRatio < 1.6) {
        // Check direction changes to ensure it's circular rather than linear back-and-forth
        // We can count sign changes of differences
        let xChanges = 0;
        let yChanges = 0;
        for (let i = 1; i < this.indexTipHistory.length - 1; i++) {
          const prevD = this.indexTipHistory[i].x - this.indexTipHistory[i - 1].x;
          const nextD = this.indexTipHistory[i + 1].x - this.indexTipHistory[i].x;
          if (Math.sign(prevD) !== Math.sign(nextD) && Math.abs(prevD) > 0.002) {
            xChanges++;
          }

          const prevDY = this.indexTipHistory[i].y - this.indexTipHistory[i - 1].y;
          const nextDY = this.indexTipHistory[i + 1].y - this.indexTipHistory[i].y;
          if (Math.sign(prevDY) !== Math.sign(nextDY) && Math.abs(prevDY) > 0.002) {
            yChanges++;
          }
        }

        // A circle would have at least one reversal in both axes (e.g. left-then-right, up-then-down)
        if (xChanges >= 1 && yChanges >= 1) {
          // Clear history so we don't double trigger
          this.indexTipHistory = [];
          return true;
        }
      }
    }

    return false;
  }

  // Detect fast swiping movements over the sliding history
  private detectSwipe(currentPalm: { x: number; y: number }): GestureId | null {
    if (this.history.length < 8) return null;

    // Compare with palm position ~8 frames ago
    const pastFrame = this.history[this.history.length - 8];
    const pastPalm = pastFrame.landmarks[9];

    const dx = currentPalm.x - pastPalm.x;
    const dy = currentPalm.y - pastPalm.y;
    const dt = (Date.now() - pastFrame.timestamp) / 1000; // in seconds

    if (dt === 0) return null;

    const speedX = dx / dt;
    const speedY = dy / dt;

    const horizontalThreshold = 0.35; // speed threshold
    const verticalThreshold = 0.35;

    // Swipe left/right
    // In camera coordinate system:
    // When mirrored, moving physical hand to left makes X smaller (or larger depending on mirror, we can normalize)
    // Let's assume standard MediaPipe coordinate: X goes 0 to 1 (left to right of image)
    // Physical hand swiping to left of screen means coordinate decreases (X goes from say 0.7 to 0.3).
    // So if dx < -0.1, it's a left swipe!
    if (Math.abs(speedX) > Math.abs(speedY)) {
      if (dx < -0.12 && Math.abs(speedX) > horizontalThreshold) {
        this.history = []; // Reset history
        return "MOVE_LEFT";
      } else if (dx > 0.12 && Math.abs(speedX) > horizontalThreshold) {
        this.history = []; // Reset history
        return "MOVE_RIGHT";
      }
    } else {
      // Swipe up/down
      // MediaPipe: Y goes 0 to 1 (top to bottom of image)
      // Moving hand upwards means Y decreases!
      if (dy < -0.12 && Math.abs(speedY) > verticalThreshold) {
        this.history = []; // Reset history
        return "MOVE_UP";
      } else if (dy > 0.12 && Math.abs(speedY) > verticalThreshold) {
        this.history = []; // Reset history
        return "MOVE_DOWN";
      }
    }

    return null;
  }
}
