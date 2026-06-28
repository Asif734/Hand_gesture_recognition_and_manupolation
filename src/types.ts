/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GestureId =
  | "MOVE_LEFT"
  | "MOVE_RIGHT"
  | "MOVE_UP"
  | "MOVE_DOWN"
  | "DETECT_FACE"
  | "FOLLOW_OBJECT"
  | "STOP_CONTINUE"
  | "RETURN_MAIN"
  | "START_RECORD"
  | "PAUSE_VIDEO"
  | "END_RECORD"
  | "ZOOM_IN"
  | "ZOOM_OUT";

export interface GestureDefinition {
  id: GestureId;
  name: string;
  description: string;
  actionDetails: string;
  category: "navigation" | "utility" | "media" | "zoom";
}

export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  gestureId: GestureId;
  gestureName: string;
  actionExecuted: string;
  confidence: number;
  handSide: "Left" | "Right";
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  favicon: string;
  contentCategory: "article" | "gallery" | "video" | "playground";
}

export interface AppSettings {
  showLandmarks: boolean;
  mirrored: boolean;
  minConfidence: number;
  continuousTrigger: boolean;
  activeHand: "Both" | "Left" | "Right";
  feedbackSound: boolean;
}

export interface MediaPipeHandsResults {
  multiHandLandmarks?: Landmark[][];
  multiHandedness?: {
    index: number;
    score: number;
    label: "Left" | "Right";
  }[];
}
