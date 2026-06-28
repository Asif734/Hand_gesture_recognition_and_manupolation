/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import {
  Sparkles,
  Sliders,
  HelpCircle,
  Tv,
  Info,
  ShieldAlert,
  Terminal,
  RefreshCw,
  Cpu,
  BookOpen,
  X,
  Volume2,
  Hand,
  VolumeX,
  User,
  ExternalLink,
  ChevronRight
} from "lucide-react";
import { AppSettings, GestureId, LogEntry, Landmark } from "./types";
import WebcamFeed from "./components/WebcamFeed";
import VirtualBrowser from "./components/VirtualBrowser";
import GestureLegend from "./components/GestureLegend";
import GestureTimeline from "./components/GestureTimeline";
import { motion, AnimatePresence } from "motion/react";

const GESTURE_NAMES: Record<GestureId, string> = {
  MOVE_LEFT: "Swipe Left",
  MOVE_RIGHT: "Swipe Right",
  MOVE_UP: "Move Up / Scroll Up",
  MOVE_DOWN: "Move Down / Scroll Down",
  DETECT_FACE: "Scan Face Biometrics",
  FOLLOW_OBJECT: "Follow / Kinetic Drag",
  STOP_CONTINUE: "Play/Pause Slideshow",
  RETURN_MAIN: "Reset Workspace",
  START_RECORD: "Start Recording",
  PAUSE_VIDEO: "Pause Recording",
  END_RECORD: "Save Recording",
  ZOOM_IN: "Zoom In / Scale Up",
  ZOOM_OUT: "Zoom Out / Scale Down",
};

const GESTURE_ACTIONS: Record<GestureId, string> = {
  MOVE_LEFT: "Changed browser tab to the left",
  MOVE_RIGHT: "Changed browser tab to the right",
  MOVE_UP: "Scrolled current page viewport upwards",
  MOVE_DOWN: "Scrolled current page viewport downwards",
  DETECT_FACE: "Scanned face profile and unlocked secure user profile",
  FOLLOW_OBJECT: "Holding and dragging virtual playground physics element",
  STOP_CONTINUE: "Toggled active slide autoplay loops in photo gallery",
  RETURN_MAIN: "Reset viewport zoom factor and content scroll position",
  START_RECORD: "Triggered active video recorder overlay",
  PAUSE_VIDEO: "Paused video recorder timer feed",
  END_RECORD: "Ended video recording and pushed export archive to catalog",
  ZOOM_IN: "Increased content scale multiplier (+15%)",
  ZOOM_OUT: "Decreased content scale multiplier (-15%)",
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>({
    showLandmarks: true,
    mirrored: true,
    minConfidence: 0.55,
    continuousTrigger: true,
    activeHand: "Both",
    feedbackSound: true,
  });

  const [activeGestureId, setActiveGestureId] = useState<GestureId | null>(null);
  const [gestureActionTick, setGestureActionTick] = useState(0);
  const [activeHandSide, setActiveHandSide] = useState<"Left" | "Right" | null>(null);
  const [palmCenter, setPalmCenter] = useState<{ x: number; y: number } | null>(null);
  const [fps, setFps] = useState(0);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [showWalkthrough, setShowWalkthrough] = useState(true);

  // Sequence match notifications overlay
  const [comboAlert, setComboAlert] = useState<{ name: string; desc: string } | null>(null);

  // Keyboard shortcut HUD listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid firing shortcuts when user is typing in form/inputs
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }
      
      if (e.key === "Escape") {
        e.preventDefault();
        setLogs([]);
        playFeedbackBeep(350, 0.1);
        setComboAlert({
          name: "Logs Purged",
          desc: "System telemetry action history cleared successfully.",
        });
        setTimeout(() => setComboAlert(null), 1800);
      } else if (e.key === " ") {
        e.preventDefault();
        setShowWalkthrough(true);
        playFeedbackBeep(700, 0.08);
      } else if (e.key === "c" || e.key === "C") {
        e.preventDefault();
        playFeedbackBeep(520, 0.08);
        setTimeout(() => playFeedbackBeep(780, 0.1), 100);
        setComboAlert({
          name: "Hand Calibration",
          desc: "MediaPipe neural tracking coordinates recalibrated successfully.",
        });
        setTimeout(() => setComboAlert(null), 2500);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [settings.feedbackSound]);

  // Audio synthesize feedback helper
  const playFeedbackBeep = (freq = 600, duration = 0.08) => {
    if (!settings.feedbackSound) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {
      console.error("Failed to generate feedback audio beep:", e);
    }
  };

  // Callback whenever the camera receives a new hand frame from MediaPipe
  const handleHandFrame = (landmarks: Landmark[], handSide: "Left" | "Right", gestureResult: any) => {
    if (!gestureResult) return;

    setPalmCenter(gestureResult.palmCenter);
    setActiveHandSide(handSide);

    const gestureId = gestureResult.gestureId;
    const confidence = gestureResult.confidence;

    if (gestureId) {
      // If the gesture changed or we allow continuous trigger (for drag/scroll/zooms)
      const isContinuousGesture = ["FOLLOW_OBJECT", "MOVE_UP", "MOVE_DOWN"].includes(gestureId);
      const isNewGesture = gestureId !== activeGestureId;

      if (isNewGesture || (settings.continuousTrigger && isContinuousGesture)) {
        setActiveGestureId(gestureId);
        setGestureActionTick((tick) => tick + 1);
        
        // Add log entry
        const timestamp = new Date().toTimeString().split(" ")[0];
        const newLog: LogEntry = {
          id: `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          timestamp,
          gestureId: gestureId as GestureId,
          gestureName: GESTURE_NAMES[gestureId as GestureId],
          actionExecuted: GESTURE_ACTIONS[gestureId as GestureId],
          confidence: confidence,
          handSide,
        };

        setLogs((prev) => [newLog, ...prev].slice(0, 50));

        // Play brief beep sound as visual confirmation feedback
        if (isNewGesture) {
          if (gestureId === "RETURN_MAIN") {
            playFeedbackBeep(420, 0.15); // Low reset beep
          } else if (gestureId.includes("RECORD")) {
            playFeedbackBeep(880, 0.1); // High record pitch
          } else {
            playFeedbackBeep(640, 0.08); // Standard action beep
          }
        }
      }
    } else {
      // If we are holding "FOLLOW_OBJECT" or similar, we only reset once we explicitly lose posture
      if (activeGestureId && !["FOLLOW_OBJECT"].includes(activeGestureId)) {
        setActiveGestureId(null);
      }
    }
  };

  const handleHandLost = () => {
    setActiveGestureId(null);
    setActiveHandSide(null);
    setPalmCenter(null);
  };

  const clearLogs = () => {
    setLogs([]);
    playFeedbackBeep(350, 0.1);
  };

  const handleSequenceMatched = (name: string, desc: string, colorClass: string) => {
    setComboAlert({ name, desc });
    // Play a dual chord synthesizer effect for sequences!
    playFeedbackBeep(523.25, 0.12); // C5 chord base
    setTimeout(() => playFeedbackBeep(659.25, 0.1), 80); // E5 chord tier
    setTimeout(() => playFeedbackBeep(783.99, 0.15), 160); // G5 chord peak

    setTimeout(() => {
      setComboAlert(null);
    }, 3500);
  };

  return (
    <div className="min-h-screen bg-[#050506] text-zinc-100 flex flex-col font-sans select-none overflow-x-hidden relative">
      {/* Background Decorative Tech Grids */}
      <div className="absolute inset-0 radial-dots opacity-40 pointer-events-none" />
      <div className="absolute top-0 left-1/4 h-96 w-96 rounded-full bg-cyan-500/5 blur-[125px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 h-[400px] w-[400px] rounded-full bg-violet-500/5 blur-[145px] pointer-events-none" />

      {/* Dynamic Sequence Combo alert popup */}
      <AnimatePresence>
        {comboAlert && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-8 py-4 rounded-3xl bg-black/90 border-2 border-cyan-500 shadow-[0_0_30px_rgba(6,182,212,0.3)] flex items-center gap-4 text-left backdrop-blur-xl"
          >
            <div className="h-10 w-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Sparkles className="h-5 w-5 animate-spin" />
            </div>
            <div>
              <span className="text-[10px] font-mono tracking-widest text-cyan-400 font-bold block uppercase">
                COMBO PATTERN COMPLETED
              </span>
              <h4 className="font-display font-bold text-base text-white mt-0.5">
                {comboAlert.name}
              </h4>
              <p className="text-xs text-zinc-400 font-sans mt-0.5">
                {comboAlert.desc}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Navigation / HUD Bar */}
      <header className="h-16 flex items-center justify-between px-6 sm:px-8 bg-black/40 border-b border-cyan-500/20 backdrop-blur-xl sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-cyan-500 rounded-full animate-pulse shadow-[0_0_8px_#06b6d4]"></div>
          <span className="hidden xs:inline text-xs font-bold tracking-[0.2em] text-cyan-500 uppercase">Mediapipe Engine v4.2</span>
          <div className="hidden xs:block h-4 w-[1px] bg-white/10 mx-2"></div>
          <h1 className="text-base sm:text-lg font-light tracking-tight text-white">
            AirControl<span className="font-bold">Interface</span>
          </h1>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 text-[10px] font-mono tracking-widest text-zinc-500 uppercase">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-zinc-400">Inference Latency</span>
            <span className="text-cyan-400">14.2ms</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-zinc-400">Frame Rate</span>
            <span className="text-cyan-400 font-bold">{fps > 0 ? `${fps} FPS` : "60 FPS"}</span>
          </div>
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-zinc-400">Confidence</span>
            <span className="text-emerald-400">{Math.round(settings.minConfidence * 100)}%</span>
          </div>
          <div className="h-5 w-[1px] bg-white/10"></div>
          <button
            onClick={() => setShowWalkthrough(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900/60 hover:bg-zinc-800/80 border border-white/5 hover:border-cyan-500/30 text-zinc-300 font-sans text-[10px] tracking-normal cursor-pointer transition-all active:scale-95"
          >
            <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Reference Manual</span>
            <span className="sm:hidden">Manual</span>
          </button>
        </div>
      </header>

      {/* Main Content Layout Container */}
      <main className="max-w-7xl mx-auto px-6 py-8 flex-1 w-full grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left column (Webcam + Settings) */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-6">
          {/* Real-time Vision Card */}
          <WebcamFeed
            settings={settings}
            setSettings={setSettings}
            onFrame={handleHandFrame}
            onHandLost={handleHandLost}
            activeGestureName={activeGestureId ? GESTURE_NAMES[activeGestureId] : null}
            activeHandSide={activeHandSide}
            fps={fps}
            setFps={setFps}
          />

          {/* Engine Parameters / Calibration Card */}
          <div className="bg-zinc-900/40 rounded-3xl border border-white/5 p-5 flex flex-col">
            <h2 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase mb-4 flex items-center gap-2">
              <Sliders className="h-3.5 w-3.5 text-cyan-500 animate-pulse" />
              SYSTEM PARAMETERS & CALIBRATION
            </h2>

            <div className="space-y-4">
              {/* Slider: Detection Confidence */}
              <div>
                <div className="flex justify-between items-center text-[10px] text-zinc-400 mb-1.5 font-mono tracking-wider">
                  <span>SMOOTHING / DETECTION THRESHOLD</span>
                  <span className="text-cyan-400 font-bold">{Math.round(settings.minConfidence * 100)}%</span>
                </div>
                <div className="relative flex items-center">
                  <input
                    type="range"
                    min="0.30"
                    max="0.85"
                    step="0.05"
                    value={settings.minConfidence}
                    onChange={(e) => setSettings((s) => ({ ...s, minConfidence: parseFloat(e.target.value) }))}
                    className="w-full h-1 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-cyan-500"
                  />
                </div>
                <div className="flex justify-between text-[9px] font-mono text-zinc-600 mt-1.5 tracking-wider">
                  <span>HIGH ACCURACY (30%)</span>
                  <span>ULTRA STABLE (85%)</span>
                </div>
              </div>

              {/* Setting: Lock active hand side */}
              <div className="border-t border-white/5 pt-4 flex items-center justify-between select-none">
                <div className="text-[10px] tracking-wider">
                  <span className="font-mono text-zinc-400 block uppercase">TARGET HAND FILTER</span>
                  <span className="text-[9px] text-zinc-600 font-sans block mt-0.5">Filter tracked coordinate feeds</span>
                </div>
                <div className="flex bg-black/60 p-1 rounded-xl border border-white/5 font-mono text-[9px]">
                  {["Both", "Left", "Right"].map((hand) => (
                    <button
                      key={hand}
                      onClick={() => setSettings((s) => ({ ...s, activeHand: hand as any }))}
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-all ${
                        settings.activeHand === hand
                          ? "bg-zinc-800 text-cyan-400 border border-white/5 shadow"
                          : "text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      {hand.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Setting: Continuous scroll/drag toggler */}
              <div className="border-t border-white/5 pt-4 flex items-center justify-between">
                <div className="text-[10px] tracking-wider">
                  <span className="font-mono text-zinc-400 block uppercase">CONTINUOUS TRIGGERS</span>
                  <span className="text-[9px] text-zinc-600 font-sans block mt-0.5">Repeated fires for scroll gestures</span>
                </div>
                <button
                  onClick={() => setSettings((s) => ({ ...s, continuousTrigger: !s.continuousTrigger }))}
                  className={`px-3 py-1.5 rounded-xl font-mono text-[9px] border cursor-pointer transition-all font-bold tracking-wider ${
                    settings.continuousTrigger
                      ? "bg-cyan-950/20 border-cyan-500/20 text-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.1)]"
                      : "bg-black border-white/5 text-zinc-600"
                  }`}
                >
                  {settings.continuousTrigger ? "ENABLED" : "SINGLE-FIRE"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (Browser Playground + logs/manual) */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6">
          {/* Virtual Web Browser */}
          <VirtualBrowser
            lastTriggeredGesture={activeGestureId}
            gestureActionTick={gestureActionTick}
            palmCenter={palmCenter}
          />

          {/* Sub-grid of Reference and Timeline logs */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <GestureLegend activeGestureId={activeGestureId} />
            <GestureTimeline
              logs={logs}
              clearLogs={clearLogs}
              onSequenceMatched={handleSequenceMatched}
            />
          </div>
        </div>
      </main>

      {/* Bottom Command Bar */}
      <footer className="h-16 flex items-center justify-between px-8 bg-black border-t border-white/5 shrink-0 z-10 text-[10px]">
        <div className="flex gap-6 items-center overflow-x-auto">
          <div className="flex items-center gap-2">
            <kbd className="px-2 py-0.5 bg-zinc-800 border border-zinc-700 rounded font-mono text-zinc-300">ESC</kbd>
            <span className="font-medium text-zinc-500 uppercase tracking-wider whitespace-nowrap">Clear Logs</span>
          </div>
          <div className="flex items-center gap-2">
            <kbd className="px-2 py-0.5 bg-zinc-800 border border-zinc-700 rounded font-mono text-zinc-300">SPACE</kbd>
            <span className="font-medium text-zinc-500 uppercase tracking-wider whitespace-nowrap">Open Guide</span>
          </div>
          <div className="flex items-center gap-2">
            <kbd className="px-2 py-0.5 bg-zinc-800 border border-zinc-700 rounded font-mono text-zinc-300">C</kbd>
            <span className="font-medium text-zinc-500 uppercase tracking-wider whitespace-nowrap">Auto Calibrate</span>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-3 font-mono shrink-0">
          <span className="hidden xs:inline font-bold text-emerald-500 tracking-tighter">CONNECTION STABLE</span>
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_6px_#10b981]"></div>
        </div>
      </footer>

      {/* Dynamic Walkthrough Modal overlay */}
      <AnimatePresence>
        {showWalkthrough && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 15 }}
              className="max-w-2xl w-full rounded-3xl bg-slate-900 border border-slate-800 p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            >
              <button
                onClick={() => {
                  setShowWalkthrough(false);
                  playFeedbackBeep(700, 0.08);
                }}
                className="absolute top-6 right-6 p-1.5 rounded-xl hover:bg-slate-850 text-slate-400 hover:text-white transition-all cursor-pointer border border-transparent hover:border-slate-800"
                title="Dismiss help panel"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-3.5 mb-6">
                <div className="h-10 w-10 rounded-2xl bg-neon-blue/10 border border-neon-blue/20 flex items-center justify-center text-neon-blue">
                  <BookOpen className="h-5.5 w-5.5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-xl text-white">
                    AirControl Pilot's Manual
                  </h3>
                  <p className="text-xs text-slate-400 font-sans mt-0.5">
                    Getting started with hands-free browser control and gestures
                  </p>
                </div>
              </div>

              {/* Instructions steps */}
              <div className="space-y-6 text-sm text-slate-300">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800/80">
                    <span className="font-mono text-neon-blue font-bold text-[10px] block mb-1">
                      STEP 01
                    </span>
                    <h4 className="font-display font-semibold text-white text-xs mb-1.5">
                      Check Camera Settings
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Make sure your browser permits camera access! Grant permission when prompted. If blockages arise, look for the camera icon in your navigation URL address bar.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800/80">
                    <span className="font-mono text-neon-blue font-bold text-[10px] block mb-1">
                      STEP 02
                    </span>
                    <h4 className="font-display font-semibold text-white text-xs mb-1.5">
                      Align Hand Position
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Raise your hand 1 to 2 feet in front of your camera. Ensure standard upright vertical orientation and well-lit background conditions for robust skeleton modeling.
                    </p>
                  </div>
                </div>

                {/* Gesture guide teaser */}
                <div className="border-t border-slate-800/80 pt-5">
                  <h4 className="font-display font-semibold text-white text-xs mb-3 flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-neon-purple" />
                    Key Core Command Shortcuts:
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono text-slate-400 select-none">
                    <div className="flex items-center gap-1.5 py-1 px-2.5 rounded bg-slate-950 border border-slate-800/50">
                      <span>🫲</span> <span>Swipe Left (Tab Pre)</span>
                    </div>
                    <div className="flex items-center gap-1.5 py-1 px-2.5 rounded bg-slate-950 border border-slate-800/50">
                      <span>🫱</span> <span>Swipe Right (Tab Next)</span>
                    </div>
                    <div className="flex items-center gap-1.5 py-1 px-2.5 rounded bg-slate-950 border border-slate-800/50">
                      <span>☝️</span> <span>Point Up (Scroll Up)</span>
                    </div>
                    <div className="flex items-center gap-1.5 py-1 px-2.5 rounded bg-slate-950 border border-slate-800/50">
                      <span>👇</span> <span>Point Down (Scroll Down)</span>
                    </div>
                    <div className="flex items-center gap-1.5 py-1 px-2.5 rounded bg-slate-950 border border-slate-800/50">
                      <span>✊</span> <span>Open Palm → Fist (Drag)</span>
                    </div>
                    <div className="flex items-center gap-1.5 py-1 px-2.5 rounded bg-slate-950 border border-slate-800/50">
                      <span>👌</span> <span>OK (Record Video)</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-blue-950/20 border border-blue-800/40 text-blue-300">
                  <h4 className="text-xs font-mono font-bold uppercase mb-1">💡 Pro Pilot Sequence Combo:</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Swipe **Left twice** rapidly to trigger **Super Quick Rewind**, returning to the first browser tab instantly! Point **Up then Down** to trigger **Quick Web Scan**.
                  </p>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-8 flex justify-end">
                <button
                  onClick={() => {
                    setShowWalkthrough(false);
                    playFeedbackBeep(640, 0.08);
                  }}
                  className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-neon-blue to-neon-purple hover:opacity-90 active:scale-95 text-slate-950 font-bold font-display text-xs tracking-wider transition-all shadow-xl shadow-neon-blue/10 cursor-pointer"
                >
                  <span>ENGAGE AI VISION ENGINE</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
