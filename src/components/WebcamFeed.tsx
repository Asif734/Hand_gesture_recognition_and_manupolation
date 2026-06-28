/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, VideoOff, Volume2, VolumeX, Eye, EyeOff } from "lucide-react";
import { AppSettings, Landmark } from "../types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface WebcamFeedProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  onFrame: (landmarks: Landmark[], handedness: "Left" | "Right", gestureResult: any) => void;
  onHandLost: () => void;
  activeGestureName: string | null;
  activeHandSide: "Left" | "Right" | null;
  fps: number;
  setFps: (fps: number) => void;
}

export default function WebcamFeed({
  settings,
  setSettings,
  onFrame,
  onHandLost,
  activeGestureName,
  activeHandSide,
  fps,
  setFps,
}: WebcamFeedProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState("Initializing camera stream...");
  const [isCameraActive, setIsCameraActive] = useState(false);

  // References for MediaPipe instances
  const handsInstanceRef = useRef<any>(null);
  const cameraInstanceRef = useRef<any>(null);

  // Count FPS
  const lastFrameTimeRef = useRef<number>(Date.now());
  const frameCountRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    let camera: any = null;
    let hands: any = null;

    const initializeMediaPipe = async () => {
      try {
        setStatusText("Detecting MediaPipe library...");
        
        // Wait up to 10 seconds for CDN scripts to load in window
        let attempts = 0;
        while ((!(window as any).Hands || !(window as any).Camera) && attempts < 50) {
          await new Promise((resolve) => setTimeout(resolve, 200));
          attempts++;
        }

        if (!(window as any).Hands || !(window as any).Camera) {
          throw new Error("MediaPipe library failed to load. Please refresh the page or check your connection.");
        }

        setStatusText("Configuring hand tracking neural network...");
        
        // Setup MediaPipe Hands
        hands = new (window as any).Hands({
          locateFile: (file: string) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
          },
        });

        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: settings.minConfidence,
          minTrackingConfidence: settings.minConfidence,
        });

        hands.onResults(handleResults);
        handsInstanceRef.current = hands;

        setStatusText("Requesting camera access permissions...");
        
        if (!videoRef.current) return;

        // Try getting user media stream
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, frameRate: { ideal: 30 } },
          audio: false,
        });

        videoRef.current.srcObject = stream;
        setIsCameraActive(true);

        setStatusText("Starting real-time tracking pipeline...");

        // Setup MediaPipe Camera Utility
        camera = new (window as any).Camera(videoRef.current, {
          onFrame: async () => {
            if (videoRef.current && handsInstanceRef.current) {
              await handsInstanceRef.current.send({ image: videoRef.current });
            }
          },
          width: 640,
          height: 480,
        });

        await camera.start();
        cameraInstanceRef.current = camera;

        if (active) {
          setLoading(false);
          setError(null);
        }
      } catch (err: any) {
        console.error("Camera/MediaPipe Init Error:", err);
        if (active) {
          setError(err.message || "Failed to start camera. Please ensure permissions are granted.");
          setLoading(false);
        }
      }
    };

    initializeMediaPipe();

    return () => {
      active = false;
      if (camera) {
        try {
          camera.stop();
        } catch (e) {
          console.error("Error stopping camera", e);
        }
      }
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Sync settings confidence threshold to MediaPipe
  useEffect(() => {
    if (handsInstanceRef.current) {
      handsInstanceRef.current.setOptions({
        minDetectionConfidence: settings.minConfidence,
        minTrackingConfidence: settings.minConfidence,
      });
    }
  }, [settings.minConfidence]);

  const sendLandmarksToBackend = async (landmarks: Landmark[]): Promise<any> => {
    try {
      const response = await fetch(`${API_URL}/api/gestures/detect`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ landmarks }),
      });

      if (!response.ok) {
        console.error("Backend error:", response.statusText);
        return null;
      }

      const data = await response.json();
      return data.result;
    } catch (error) {
      console.error("Failed to contact gesture detection backend:", error);
      return null;
    }
  };

  const handleResults = (results: any) => {
    // Compute FPS
    const now = Date.now();
    frameCountRef.current++;
    if (now - lastFrameTimeRef.current >= 1000) {
      setFps(Math.round((frameCountRef.current * 1000) / (now - lastFrameTimeRef.current)));
      frameCountRef.current = 0;
      lastFrameTimeRef.current = now;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas dimensions matching container
    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    ctx.clearRect(0, 0, width, height);

    ctx.save();
    // Mirror the feed if set
    if (settings.mirrored) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }

    // Draw video frame on canvas background
    if (videoRef.current && videoRef.current.readyState >= 2) {
      ctx.drawImage(videoRef.current, 0, 0, width, height);
    }

    // Draw black overlay with lower opacity for better contrast of glowing HUD landmarks
    ctx.fillStyle = "rgba(15, 23, 42, 0.15)";
    ctx.fillRect(0, 0, width, height);

    let hasHand = false;

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const landmarks: Landmark[] = results.multiHandLandmarks[0];
      const handednessLabel: "Left" | "Right" = results.multiHandedness[0].label;

      // Check if we should ignore this hand side based on settings
      const shouldProcess =
        settings.activeHand === "Both" ||
        (settings.activeHand === "Left" && handednessLabel === "Left") ||
        (settings.activeHand === "Right" && handednessLabel === "Right");

      if (shouldProcess) {
        hasHand = true;
        
        // Send landmarks to backend for gesture detection
        sendLandmarksToBackend(landmarks).then((gestureResult) => {
          onFrame(landmarks, handednessLabel, gestureResult);
        });

        // Render skeleton if enabled
        if (settings.showLandmarks) {
          drawHandHUD(ctx, landmarks, width, height, handednessLabel);
        }
      }
    }

    if (!hasHand) {
      onHandLost();
    }

    ctx.restore();
  };

  const drawHandHUD = (
    ctx: CanvasRenderingContext2D,
    landmarks: Landmark[],
    width: number,
    height: number,
    side: "Left" | "Right"
  ) => {
    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
      [5, 6], [6, 7], [7, 8],          // Index
      [9, 10], [10, 11], [11, 12],     // Middle
      [13, 14], [14, 15], [15, 16],    // Ring
      [17, 18], [18, 19], [19, 20],    // Pinky
      [0, 5], [5, 9], [9, 13], [13, 17], [0, 17] // Palm
    ];

    // Glow effects setup
    ctx.shadowBlur = 10;
    ctx.shadowColor = side === "Right" ? "#00f2fe" : "#ff007f"; // Cyan for right hand, pink for left hand

    // Draw bone connection lines with glowing neon stroke
    ctx.lineWidth = 4;
    ctx.strokeStyle = side === "Right" ? "rgba(0, 242, 254, 0.85)" : "rgba(255, 0, 127, 0.85)";
    ctx.lineCap = "round";

    connections.forEach(([i1, i2]) => {
      const pt1 = landmarks[i1];
      const pt2 = landmarks[i2];
      
      ctx.beginPath();
      ctx.moveTo(pt1.x * width, pt1.y * height);
      ctx.lineTo(pt2.x * width, pt2.y * height);
      ctx.stroke();
    });

    // Draw glowing joints/knuckles
    ctx.shadowBlur = 8;
    landmarks.forEach((pt, index) => {
      ctx.beginPath();
      const x = pt.x * width;
      const y = pt.y * height;

      // Tips are highlighted differently
      const isTip = [4, 8, 12, 16, 20].includes(index);
      const isPalmCenter = index === 9; // Landmark 9 is the palm center / middle knuckle

      if (isPalmCenter) {
        // Glowing cyan laser ring around main control pointer (palm center)
        ctx.shadowColor = "#22d3ee"; // Cyan laser glow
        ctx.fillStyle = "#22d3ee";
        ctx.arc(x, y, 10, 0, 2 * Math.PI);
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (isTip) {
        ctx.shadowColor = "#39ff14"; // Green for other tips
        ctx.fillStyle = "#22c55e";
        ctx.arc(x, y, 7, 0, 2 * Math.PI);
        ctx.fill();
      } else {
        ctx.shadowColor = side === "Right" ? "#00f2fe" : "#ff007f";
        ctx.fillStyle = "#ffffff";
        ctx.arc(x, y, 5, 0, 2 * Math.PI);
        ctx.fill();
      }
    });

    // Draw active gesture HUD label hovering near the palm center
    if (activeGestureName && landmarks[9]) {
      const palm = landmarks[9];
      const labelX = palm.x * width;
      const labelY = (palm.y * height) - 28;

      ctx.shadowBlur = 4;
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.strokeStyle = side === "Right" ? "#00f2fe" : "#ff007f";
      ctx.lineWidth = 1;

      const text = `${side}: ${activeGestureName}`;
      ctx.font = "bold 11px 'JetBrains Mono', monospace";
      const textWidth = ctx.measureText(text).width;

      // Box
      ctx.beginPath();
      ctx.roundRect(labelX - textWidth / 2 - 8, labelY - 14, textWidth + 16, 22, 4);
      ctx.fill();
      ctx.stroke();

      // Text
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(text, labelX, labelY + 1);
    }
  };

  const handleRestart = () => {
    setLoading(true);
    setError(null);
    setStatusText("Rebooting MediaPipe session...");
    window.location.reload();
  };

  return (
    <div id="webcam-card" className="relative flex flex-col h-[380px] md:h-[450px] rounded-3xl bg-zinc-950 border border-white/5 overflow-hidden shadow-2xl scanline-effect">
      {/* Top HUD Bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-cyan-500/20 bg-black/40 z-10 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <span className={`flex h-2 w-2 rounded-full ${isCameraActive && !loading ? "bg-cyan-400 shadow-[0_0_8px_#06b6d4]" : "bg-rose-500 animate-pulse"}`} />
            {isCameraActive && !loading && (
              <span className="absolute top-0 left-0 inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75 animate-ping" />
            )}
          </div>
          <span className="font-mono text-[10px] font-bold tracking-widest text-cyan-500 uppercase">
            LIVE STREAM VISION
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[9px] uppercase tracking-wider">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-black border border-white/5 text-zinc-400">
            <span>HAND:</span>
            <span className="text-cyan-400 font-bold">{activeHandSide || "SEARCHING"}</span>
          </div>
          <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-black border border-white/5 text-zinc-400">
            <span className="text-zinc-500">FPS:</span>
            <span className={fps > 15 ? "text-cyan-400 font-bold" : "text-amber-400"}>
              {loading ? "--" : fps}
            </span>
          </div>
        </div>
      </div>

      {/* Gesture Detection HUD Bar */}
      <div className="bg-[#0b0c10] border-b border-white/5 px-6 py-2.5 flex items-center justify-between transition-all select-none shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-mono font-bold tracking-widest text-zinc-500 uppercase">
            DETECTION STATUS:
          </span>
          {activeGestureName ? (
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping shadow-[0_0_6px_#06b6d4]" />
              <span className="text-[9px] font-mono font-bold text-cyan-400 tracking-wider uppercase">
                COGNITION DETECTED
              </span>
            </span>
          ) : (
            <span className="text-[9px] font-mono font-bold text-zinc-600 tracking-wider uppercase">
              SCANNING CORRELATION FEED...
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {activeGestureName ? (
            <div className="flex items-center gap-2 bg-cyan-950/35 border border-cyan-500/20 px-2.5 py-1 rounded-lg shadow-[0_0_8px_rgba(6,182,212,0.1)]">
              <span className="text-[10px] font-mono font-black tracking-widest text-cyan-400 uppercase">
                {activeGestureName}
              </span>
              <span className="text-[8px] font-mono text-zinc-400 font-bold uppercase tracking-wider">
                ({activeHandSide || "BOTH"} HAND)
              </span>
            </div>
          ) : (
            <div className="text-[9px] font-mono text-zinc-500 tracking-wider uppercase bg-zinc-900/10 border border-white/5 px-2.5 py-1 rounded-lg">
              Awaiting Gesture
            </div>
          )}
        </div>
      </div>

      {/* Camera Stage */}
      <div className="relative flex-1 bg-slate-950 flex items-center justify-center">
        {/* Dynamic On-Screen Gesture Overlay */}
        {activeGestureName && (
          <div className="absolute top-4 left-4 right-4 z-10 pointer-events-none">
            <div className="bg-black/90 backdrop-blur-md border border-cyan-500/30 rounded-2xl p-3 flex items-center justify-between shadow-[0_0_20px_rgba(6,182,212,0.2)]">
              <div className="flex items-center gap-3">
                <div className="h-7 w-7 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                  <span className="text-sm">⚡</span>
                </div>
                <div>
                  <span className="text-[8px] font-mono tracking-widest text-zinc-500 font-bold block uppercase leading-none">
                    ACTIVE GESTURE DETECTED
                  </span>
                  <span className="text-xs font-mono font-black tracking-widest text-cyan-400 block uppercase mt-1 leading-none">
                    {activeGestureName}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-cyan-950/40 border border-cyan-500/20 font-mono text-[9px] text-cyan-300 uppercase tracking-widest">
                {activeHandSide || "BOTH"} HAND
              </div>
            </div>
          </div>
        )}
        {/* Hidden Video Source */}
        <video
          ref={videoRef}
          className="hidden"
          playsInline
          muted
          autoPlay
          width="640"
          height="480"
        />

        {/* Live HUD Canvas */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Loading HUD overlay */}
        {loading && (
          <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center p-6 text-center z-20">
            <div className="relative flex items-center justify-center mb-6">
              <RefreshCw className="h-10 w-10 text-cyan-400 animate-spin" />
              <Camera className="absolute h-4 w-4 text-white" />
            </div>
            <h3 className="font-mono text-xs font-bold text-zinc-200 tracking-widest uppercase mb-2">
              INITIALIZING VISION CORE
            </h3>
            <p className="text-zinc-500 text-[10px] font-mono max-w-xs leading-relaxed animate-pulse uppercase tracking-wider">
              {statusText}
            </p>
          </div>
        )}

        {/* Error Fallback */}
        {error && (
          <div className="absolute inset-0 bg-[#050506] flex flex-col items-center justify-center p-6 text-center z-20">
            <VideoOff className="h-10 w-10 text-rose-500 mb-4" />
            <h3 className="font-mono text-xs font-bold text-rose-400 uppercase tracking-widest mb-2">
              VISION FEED OFFLINE
            </h3>
            <p className="text-zinc-500 text-[10px] font-mono max-w-sm mb-6 leading-relaxed uppercase tracking-wider">
              {error}
            </p>
            <button
              onClick={handleRestart}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-950/40 hover:bg-rose-900/40 border border-rose-500/30 active:scale-95 text-rose-400 font-bold text-[9px] font-mono tracking-widest uppercase transition-all shadow-lg cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              RESET VISION PIPELINE
            </button>
          </div>
        )}
      </div>

      {/* Floating Canvas Controls Overlay */}
      {!loading && !error && (
        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none z-10">
          <div className="flex gap-2">
            <button
              onClick={() => setSettings((s) => ({ ...s, showLandmarks: !s.showLandmarks }))}
              className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/80 hover:bg-zinc-900 border border-white/10 text-zinc-300 font-bold text-[9px] font-mono uppercase tracking-widest transition-all cursor-pointer"
              title="Toggle HUD Landmarks overlay"
            >
              {settings.showLandmarks ? <Eye className="h-3.5 w-3.5 text-cyan-400" /> : <EyeOff className="h-3.5 w-3.5 text-zinc-500" />}
              HUD SKELETAL
            </button>
            <button
              onClick={() => setSettings((s) => ({ ...s, mirrored: !s.mirrored }))}
              className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/80 hover:bg-zinc-900 border border-white/10 text-zinc-300 font-bold text-[9px] font-mono uppercase tracking-widest transition-all cursor-pointer"
              title="Mirror video view"
            >
              <RefreshCw className="h-3 w-3 text-cyan-400" />
              MIRROR VIEW
            </button>
          </div>

          <button
            onClick={() => setSettings((s) => ({ ...s, feedbackSound: !s.feedbackSound }))}
            className="pointer-events-auto p-2 rounded-lg bg-black/80 hover:bg-zinc-900 border border-white/10 text-zinc-300 transition-all cursor-pointer"
            title="Toggle Audio Feedback Beep"
          >
            {settings.feedbackSound ? <Volume2 className="h-3.5 w-3.5 text-cyan-400" /> : <VolumeX className="h-3.5 w-3.5 text-zinc-500" />}
          </button>
        </div>
      )}
    </div>
  );
}
