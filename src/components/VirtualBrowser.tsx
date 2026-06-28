/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
import {
  Search,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Plus,
  Compass,
  FileText,
  Image as ImageIcon,
  Tv,
  Gamepad2,
  Lock,
  Tv2,
  Video,
  Pause,
  Download,
  Flame,
  UserCheck
} from "lucide-react";
import { BrowserTab, GestureId } from "../types";
import { motion, AnimatePresence } from "motion/react";

interface VirtualBrowserProps {
  lastTriggeredGesture: GestureId | null;
  gestureActionTick: number;
  palmCenter: { x: number; y: number } | null;
}

const TABS: BrowserTab[] = [
  {
    id: "article",
    title: "Visions of Mars - Science Weekly",
    url: "https://cosmos-weekly.net/mars-exploration",
    favicon: "compass",
    contentCategory: "article",
  },
  {
    id: "gallery",
    title: "Aesthetic Spatial Design - Gallery",
    url: "https://spacemods.design/gallery",
    favicon: "gallery",
    contentCategory: "gallery",
  },
  {
    id: "video",
    title: "Solar Wind Live Stream Feed",
    url: "https://solarfeed.stream/live",
    favicon: "video",
    contentCategory: "video",
  },
  {
    id: "playground",
    title: "NeuroSphere - Physics Sandbox",
    url: "https://neurosphere.io/playground",
    favicon: "playground",
    contentCategory: "playground",
  },
];

export default function VirtualBrowser({
  lastTriggeredGesture,
  gestureActionTick,
  palmCenter,
}: VirtualBrowserProps) {
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);
  const [showNotification, setShowNotification] = useState<{ text: string; subText?: string; color: string } | null>(null);

  // Recording feature states
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedVideos, setRecordedVideos] = useState<{ id: string; duration: number; timestamp: string }[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Slideshow state for gallery
  const [slideshowActive, setSlideshowActive] = useState(false);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const slideshowTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Physics sphere drag-and-drop state
  const sandboxContainerRef = useRef<HTMLDivElement | null>(null);
  const [bubblePos, setBubblePos] = useState({ x: 180, y: 120 });
  const [isBubbleHeld, setIsBubbleHeld] = useState(false);

  // Face unlock state
  const [isFaceDetected, setIsFaceDetected] = useState(false);

  const activeTab = TABS[activeTabIndex];

  // Map gestures to browser actions
  useEffect(() => {
    if (!lastTriggeredGesture) return;

    triggerAction(lastTriggeredGesture);
  }, [lastTriggeredGesture, gestureActionTick]);

  // Handle continuous dragging coordinate updates
  useEffect(() => {
    if (activeTab.contentCategory === "playground" && palmCenter) {
      if (lastTriggeredGesture === "FOLLOW_OBJECT") {
        // Fist hold triggers "FOLLOW_OBJECT"
        setIsBubbleHeld(true);
        if (sandboxContainerRef.current) {
          const rect = sandboxContainerRef.current.getBoundingClientRect();
          // Map normalized MediaPipe coords (0 to 1) to sandbox pixel space
          // Note: MediaPipe X goes 0 to 1, left to right.
          const localX = (1 - palmCenter.x) * rect.width; // Flip if mirrored, or handle mapping
          const localY = palmCenter.y * rect.height;
          
          setBubblePos({
            x: Math.min(Math.max(localX, 20), rect.width - 20),
            y: Math.min(Math.max(localY, 20), rect.height - 20),
          });
        }
      } else {
        setIsBubbleHeld(false);
      }
    } else {
      setIsBubbleHeld(false);
    }
  }, [palmCenter, lastTriggeredGesture, activeTabIndex]);

  // Autoplay Slideshow Timer
  useEffect(() => {
    if (slideshowActive) {
      slideshowTimerRef.current = setInterval(() => {
        setCurrentSlideIndex((prev) => (prev + 1) % 4);
      }, 2500);
    } else {
      if (slideshowTimerRef.current) clearInterval(slideshowTimerRef.current);
    }
    return () => {
      if (slideshowTimerRef.current) clearInterval(slideshowTimerRef.current);
    };
  }, [slideshowActive]);

  // Video Recording Timer
  useEffect(() => {
    if (isRecording && !isRecordingPaused) {
      recordingTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } else {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    }
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, [isRecording, isRecordingPaused]);

  const triggerAction = (gesture: GestureId) => {
    switch (gesture) {
      case "MOVE_LEFT":
        // Switch tab left
        setActiveTabIndex((prev) => (prev > 0 ? prev - 1 : TABS.length - 1));
        showActionToast("Tab Switched Left", "Navigated to previous tab", "text-neon-blue");
        break;

      case "MOVE_RIGHT":
        // Switch tab right
        setActiveTabIndex((prev) => (prev < TABS.length - 1 ? prev + 1 : 0));
        showActionToast("Tab Switched Right", "Navigated to next tab", "text-neon-blue");
        break;

      case "MOVE_UP":
        // Scroll page up
        setScrollOffset((prev) => Math.max(prev - 120, 0));
        showActionToast("Scroll Up", "Scrolled page viewport up", "text-emerald-400");
        break;

      case "MOVE_DOWN":
        // Scroll page down
        setScrollOffset((prev) => Math.min(prev + 120, 400));
        showActionToast("Scroll Down", "Scrolled page viewport down", "text-emerald-400");
        break;

      case "DETECT_FACE":
        setIsFaceDetected(true);
        showActionToast("Face Identified", "Secure profile unlocked successfully!", "text-neon-purple");
        break;

      case "STOP_CONTINUE":
        // Toggle slideshow play/pause
        setSlideshowActive((prev) => !prev);
        showActionToast(
          !slideshowActive ? "Slideshow Playing" : "Slideshow Paused",
          "Toggled dynamic media auto-cycles",
          "text-amber-400"
        );
        break;

      case "START_RECORD":
        if (!isRecording) {
          setIsRecording(true);
          setIsRecordingPaused(false);
          setRecordSeconds(0);
          showActionToast("Video Recorder Online", "Recording live browser viewport", "text-rose-500 animate-pulse");
        }
        break;

      case "PAUSE_VIDEO":
        if (isRecording) {
          setIsRecordingPaused(true);
          showActionToast("Video Paused", "Recording timer halted", "text-yellow-500");
        }
        break;

      case "END_RECORD":
        if (isRecording) {
          setIsRecording(false);
          setIsRecordingPaused(false);
          const duration = recordSeconds;
          setRecordedVideos((prev) => [
            { id: `rec_${Date.now()}`, duration, timestamp: new Date().toLocaleTimeString() },
            ...prev,
          ]);
          showActionToast("Recording Exported", `Saved video feed of ${duration}s`, "text-green-400");
        }
        break;

      case "ZOOM_IN":
        setZoomScale((z) => Math.min(z + 0.15, 1.6));
        showActionToast("Page Scaled Up", `Zoom multiplier: ${Math.round((zoomScale + 0.15) * 100)}%`, "text-cyan-400");
        break;

      case "ZOOM_OUT":
        setZoomScale((z) => Math.max(z - 0.15, 0.7));
        showActionToast("Page Scaled Down", `Zoom multiplier: ${Math.round((zoomScale - 0.15) * 100)}%`, "text-cyan-400");
        break;

      case "RETURN_MAIN":
        // Reset everything
        setScrollOffset(0);
        setZoomScale(1);
        setSlideshowActive(false);
        setIsFaceDetected(false);
        showActionToast("Workspace Reset", "Returned to default scale and scroll offset", "text-red-400");
        break;

      default:
        break;
    }
  };

  const showActionToast = (text: string, subText: string, color: string) => {
    setShowNotification({ text, subText, color });
    // Keep visible for 2.2 seconds
    const timer = setTimeout(() => {
      setShowNotification(null);
    }, 2200);
    return () => clearTimeout(timer);
  };

  const getFavicon = (category: string) => {
    switch (category) {
      case "article":
        return <FileText className="h-4 w-4 text-emerald-400" />;
      case "gallery":
        return <ImageIcon className="h-4 w-4 text-amber-400" />;
      case "video":
        return <Tv2 className="h-4 w-4 text-rose-400" />;
      case "playground":
        return <Gamepad2 className="h-4 w-4 text-neon-blue" />;
      default:
        return <Compass className="h-4 w-4 text-slate-400" />;
    }
  };

  // Humanize time (00:03)
  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col h-[520px] rounded-3xl bg-zinc-950 border border-white/5 shadow-inner overflow-hidden">
      {/* Browser Chrome Header */}
      <div className="flex flex-col border-b border-cyan-500/20 bg-black/40 backdrop-blur-md px-4 py-3 select-none">
        {/* Row 1: Window Dots, Tab List, Plus */}
        <div className="flex items-center gap-4">
          <div className="flex gap-1.5 shrink-0">
            <span className="h-2 w-2 rounded-full bg-rose-500/80" />
            <span className="h-2 w-2 rounded-full bg-amber-500/80" />
            <span className="h-2 w-2 rounded-full bg-emerald-500/80" />
          </div>

          <div className="flex-1 flex gap-1.5 overflow-x-auto scrollbar-none pr-12">
            {TABS.map((tab, idx) => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTabIndex(idx);
                  setScrollOffset(0);
                  setZoomScale(1);
                }}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-[10px] font-mono uppercase tracking-widest border transition-all cursor-pointer ${
                  activeTabIndex === idx
                    ? "bg-black text-cyan-400 border-cyan-500/30 shadow-md font-bold"
                    : "bg-zinc-900/20 text-zinc-500 hover:text-zinc-300 border-transparent"
                }`}
              >
                {getFavicon(tab.contentCategory)}
                <span className="max-w-[120px] truncate">{tab.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Navigation arrows, URL Input field */}
        <div className="flex items-center gap-3 mt-3">
          <div className="flex gap-1.5 text-zinc-500 shrink-0">
            <button className="p-1 rounded-lg hover:bg-zinc-900 hover:text-zinc-300 cursor-pointer">
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button className="p-1 rounded-lg hover:bg-zinc-900 hover:text-zinc-300 cursor-pointer">
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => {
                setScrollOffset(0);
                setZoomScale(1);
              }}
              className="p-1 rounded-lg hover:bg-zinc-900 hover:text-zinc-300 active:scale-95 transition-transform cursor-pointer"
              title="Reset Zoom/Scroll"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black border border-white/5 text-zinc-400 text-xs font-mono">
            <Lock className="h-3 w-3 text-emerald-500" />
            <span className="text-zinc-400/90 truncate">{activeTab.url}</span>
          </div>

          <div className="flex gap-2 shrink-0 items-center">
            {isFaceDetected && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-950/50 border border-violet-500/30 text-violet-300 text-[9px] font-mono uppercase tracking-wider">
                <UserCheck className="h-3 w-3 text-violet-400 animate-pulse" />
                <span>USER RECOGNIZED</span>
              </div>
            )}
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black text-[10px] font-mono border border-white/5 text-zinc-400">
              <span>Zoom:</span>
              <span className="text-cyan-400 font-bold">{Math.round(zoomScale * 100)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Browser Webpage Content Stage */}
      <div className="relative flex-1 bg-black/10 overflow-hidden flex flex-col">
        {/* Dynamic HUD Gesture Alert / Trigger notification */}
        <AnimatePresence>
          {showNotification && (
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-5 py-3 rounded-2xl bg-black/95 border border-cyan-500/30 shadow-2xl flex flex-col items-center justify-center text-center gap-0.5 min-w-[260px] pointer-events-none shadow-[0_0_15px_rgba(6,182,212,0.15)]"
            >
              <span className={`font-mono font-bold text-[10px] tracking-widest uppercase ${showNotification.color}`}>
                {showNotification.text}
              </span>
              {showNotification.subText && (
                <span className="font-mono text-[9px] text-zinc-500 uppercase tracking-wider">
                  {showNotification.subText}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Video Recorder HUD Overlay */}
        {isRecording && (
          <div className="absolute top-4 right-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-950 border border-rose-500 text-white font-mono text-[10px] shadow-lg animate-pulse">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span>REC {formatTime(recordSeconds)}</span>
            {isRecordingPaused && <span className="text-yellow-400 ml-1">PAUSED</span>}
          </div>
        )}

        {/* Scaled and Scrolled Viewport Wrapper */}
        <div
          className="flex-1 p-6 overflow-y-auto scroll-smooth transition-transform duration-300 select-none"
          style={{
            transform: `scale(${zoomScale})`,
            transformOrigin: "center top",
          }}
        >
          {/* Scroll Content Controller */}
          <div
            className="transition-transform duration-300"
            style={{ transform: `translateY(-${scrollOffset}px)` }}
          >
            {/* Render Category Specific Simulators */}

            {/* TAB 1: ARTICLE */}
            {activeTab.contentCategory === "article" && (
              <div className="space-y-6 max-w-xl mx-auto text-slate-300">
                <span className="text-[10px] font-mono font-bold tracking-widest text-emerald-400 uppercase bg-emerald-500/10 px-2 py-1 rounded-md">
                  Cosmology News
                </span>
                <h1 className="font-display font-bold text-2xl text-white tracking-tight leading-tight">
                  Unveiling the Ancient Rivers of Mars: Satellite Imagery Detects Sediment Channels
                </h1>
                <div className="flex items-center gap-3 border-y border-slate-800 py-3 text-xs text-slate-400 font-mono">
                  <span>By Dr. Sarah Vance</span>
                  <span>•</span>
                  <span>June 2026</span>
                  <span>•</span>
                  <span>4 min read</span>
                </div>

                <p className="text-sm leading-relaxed font-sans text-slate-300/90">
                  Recent multi-spectral analysis from the Mars Reconnaissance Orbiter has unveiled incredibly dense systems of paleo-riverbeds winding through the southern Highlands. These features, previously obscured by layered fine dust deposits, have been modeled in high-resolution, proving the existence of persistent, warm river torrents flowing across the red sands billions of years ago.
                </p>

                <div className="h-36 rounded-2xl bg-slate-950 border border-slate-800/80 relative overflow-hidden flex items-center justify-center text-center">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(224,96,54,0.18)_0%,transparent_70%)]" />
                  <div className="z-10 px-4">
                    <span className="text-[10px] font-mono text-amber-500/80 mb-1 block">Satellite Projection 3B</span>
                    <span className="text-xs text-slate-400 max-w-sm block">Topography profile of Ares Vallis showing branching deltaic fans.</span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed font-sans text-slate-300/90">
                  These river beds indicate a hydrological cycle far more vigorous than previously hypothesized. Scientists suggest that Mars’ carbon dioxide atmosphere must have been dense enough to trigger a persistent greenhouse state, maintaining temperatures above freezing and enabling heavy regional rainstorms.
                </p>

                <p className="text-sm leading-relaxed font-sans text-slate-300/90">
                  "The deltaic fans we are observing in the data exhibit sediment sorting identical to terrestrial mountain runoff channels," remarks Dr. Vance. "We aren't just looking at transient flash floods—this was an active, decades-long hydrological system."
                </p>

                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800/80">
                  <h4 className="text-xs font-mono font-semibold text-white mb-2">Navigation Prompt:</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    💡 Scroll down by pointing your index finger downwards, or swipe left/right to browse other virtual workspace apps!
                  </p>
                </div>
              </div>
            )}

            {/* TAB 2: PHOTO GALLERY */}
            {activeTab.contentCategory === "gallery" && (
              <div className="space-y-6 max-w-2xl mx-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono tracking-widest text-amber-500 uppercase">
                      Architecture & Design
                    </span>
                    <h2 className="font-display font-bold text-xl text-white tracking-tight mt-1">
                      Geometric Ambient Spaces
                    </h2>
                  </div>
                  <button
                    onClick={() => setSlideshowActive(!slideshowActive)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-display tracking-wide font-medium border cursor-pointer transition-all ${
                      slideshowActive
                        ? "bg-amber-500 border-amber-600 text-slate-950"
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {slideshowActive ? <Pause className="h-3.5 w-3.5 animate-pulse" /> : <Flame className="h-3.5 w-3.5" />}
                    <span>{slideshowActive ? "Slideshow Playing" : "Start Autoplay"}</span>
                  </button>
                </div>

                {/* Main Visual Carousel Stage */}
                <div className="relative h-56 rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center">
                  <div className="absolute top-4 left-4 z-10 px-2 py-0.5 rounded bg-slate-900/90 text-[10px] font-mono text-slate-400 border border-slate-800">
                    IMAGE {currentSlideIndex + 1} OF 4
                  </div>

                  {currentSlideIndex === 0 && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.15)_0%,transparent_80%)]">
                      <div className="h-16 w-16 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center mb-4 text-blue-400">
                        <Compass className="h-8 w-8" />
                      </div>
                      <h3 className="font-display font-medium text-white text-base">The Cybernetic Atrium</h3>
                      <p className="text-slate-400 text-xs mt-1 max-w-xs">Brutalist concrete concrete arches integrated with holographic lighting channels.</p>
                    </div>
                  )}

                  {currentSlideIndex === 1 && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.15)_0%,transparent_80%)]">
                      <div className="h-16 w-16 rounded-full bg-purple-500/10 border border-purple-500/30 flex items-center justify-center mb-4 text-purple-400">
                        <ImageIcon className="h-8 w-8" />
                      </div>
                      <h3 className="font-display font-medium text-white text-base">Monolithic Slate Lounge</h3>
                      <p className="text-slate-400 text-xs mt-1 max-w-xs">Low-profile basalt stone blocks accented by a warm central fireplace.</p>
                    </div>
                  )}

                  {currentSlideIndex === 2 && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(circle_at_center,rgba(236,72,153,0.15)_0%,transparent_80%)]">
                      <div className="h-16 w-16 rounded-full bg-pink-500/10 border border-pink-500/30 flex items-center justify-center mb-4 text-pink-400">
                        <Tv2 className="h-8 w-8" />
                      </div>
                      <h3 className="font-display font-medium text-white text-base">Zen Floating Observatory</h3>
                      <p className="text-slate-400 text-xs mt-1 max-w-xs">Minimalist tatami rooms hovering over an obsidian meditation pond.</p>
                    </div>
                  )}

                  {currentSlideIndex === 3 && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.15)_0%,transparent_80%)]">
                      <div className="h-16 w-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-4 text-emerald-400">
                        <Search className="h-8 w-8" />
                      </div>
                      <h3 className="font-display font-medium text-white text-base">Biosphere Greenhouse Hub</h3>
                      <p className="text-slate-400 text-xs mt-1 max-w-xs">Multi-tiered hydroponic gardens encased inside geodesic glass domes.</p>
                    </div>
                  )}
                </div>

                {/* Sub thumbnails grid */}
                <div className="grid grid-cols-4 gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setCurrentSlideIndex(idx);
                        setSlideshowActive(false);
                      }}
                      className={`h-12 rounded-xl bg-slate-950 border text-slate-400 text-xs font-mono flex items-center justify-center transition-all cursor-pointer ${
                        currentSlideIndex === idx
                          ? "border-amber-500 text-amber-500 font-bold bg-amber-500/5 shadow-md"
                          : "border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      #0{idx + 1}
                    </button>
                  ))}
                </div>

                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800/80">
                  <h4 className="text-xs font-mono font-semibold text-white mb-2">Interactive Gestures:</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    💡 Pinch your fingers and open them to **Zoom In**, pinch together to **Zoom Out**. Give a **Thumbs Up** (hold 1s) to play/pause slideshow autoplay!
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: CINEMA/VIDEO */}
            {activeTab.contentCategory === "video" && (
              <div className="space-y-6 max-w-xl mx-auto">
                <div>
                  <span className="text-[10px] font-mono tracking-widest text-rose-500 uppercase flex items-center gap-1.5">
                    <Video className="h-3 w-3 animate-pulse" />
                    LIVE TELEMETRY FEED
                  </span>
                  <h2 className="font-display font-bold text-xl text-white tracking-tight mt-1">
                    Solar Corona Wavefront Broadcast
                  </h2>
                </div>

                {/* Interactive Player Frame */}
                <div className="relative aspect-video rounded-3xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden">
                  <div className="absolute inset-0 bg-[linear-gradient(rgba(244,63,94,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(244,63,94,0.06)_1px,transparent_1px)] bg-[size:20px_20px]" />
                  
                  {/* Rotating sun graphics */}
                  <div className="relative h-28 w-28 rounded-full bg-rose-500/15 border border-rose-500/40 flex items-center justify-center shadow-[0_0_30px_rgba(244,63,94,0.1)] animate-pulse">
                    <span className="h-16 w-16 rounded-full bg-rose-500/20 blur-md absolute" />
                    <span className="text-[9px] font-mono text-rose-400 font-bold">SOLAR CORE</span>
                  </div>

                  <div className="absolute bottom-4 left-4 font-mono text-[9px] text-slate-400 flex flex-col gap-0.5 z-10">
                    <span>Frequency: 5.48 GHz</span>
                    <span>Status: High Turbulence Stream</span>
                  </div>
                </div>

                {/* Local Saved Video Gallery */}
                <div className="space-y-3">
                  <h3 className="text-xs font-mono font-bold text-slate-300">
                    Captured Video Archives ({recordedVideos.length})
                  </h3>
                  {recordedVideos.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500 font-sans">
                      No video archives recorded yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 max-h-32 overflow-y-auto">
                      {recordedVideos.map((video) => (
                        <div
                          key={video.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-xs font-mono"
                        >
                          <div className="flex items-center gap-2">
                            <Download className="h-3.5 w-3.5 text-rose-500" />
                            <div className="flex flex-col">
                              <span className="text-slate-300">Archive_{video.id.substring(4, 9)}</span>
                              <span className="text-[9px] text-slate-500">{video.timestamp}</span>
                            </div>
                          </div>
                          <span className="text-rose-400 font-semibold">{video.duration}s</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800/80">
                  <h4 className="text-xs font-mono font-semibold text-white mb-2">Camera Controls Shortcut:</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    💡 Hold **OK sign** for 1s to start recording, **Fist** for 1s to pause, and **Victory Sign** for 2s to stop recording and archive!
                  </p>
                </div>
              </div>
            )}

            {/* TAB 4: PLAYGROUND PHYSICS SANDBOX */}
            {activeTab.contentCategory === "playground" && (
              <div className="space-y-6 max-w-xl mx-auto">
                <div>
                  <span className="text-[10px] font-mono tracking-widest text-neon-blue uppercase">
                    Interactive Interface
                  </span>
                  <h2 className="font-display font-bold text-xl text-white tracking-tight mt-1">
                    Direct Kinetic Manipulation
                  </h2>
                </div>

                {/* Sandbox Canvas */}
                <div
                  ref={sandboxContainerRef}
                  className="relative h-56 rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center cursor-crosshair"
                >
                  <div className="absolute top-3 left-3 z-10 text-[9px] font-mono text-slate-500">
                    SPHERE POSITION: X: {Math.round(bubblePos.x)}, Y: {Math.round(bubblePos.y)}
                  </div>

                  {/* Drag Handle Bubble */}
                  <div
                    className={`absolute rounded-full flex items-center justify-center select-none font-mono text-[9px] font-bold transition-all duration-75 ${
                      isBubbleHeld
                        ? "h-14 w-14 bg-neon-blue border-2 border-white text-slate-950 font-black scale-110 shadow-[0_0_20px_rgba(0,242,254,0.8)]"
                        : "h-12 w-12 bg-slate-900 border border-slate-700 text-slate-300 shadow-md hover:border-neon-blue"
                    }`}
                    style={{
                      left: `${bubblePos.x - 24}px`,
                      top: `${bubblePos.y - 24}px`,
                    }}
                  >
                    {isBubbleHeld ? "HELD" : "GRAB"}
                  </div>

                  {/* Physics visual target circles */}
                  <div className="absolute h-28 w-28 rounded-full border border-dashed border-slate-800/60 flex items-center justify-center">
                    <span className="text-[8px] text-slate-600 font-mono tracking-wider">TARGET FIELD</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800/80">
                  <h4 className="text-xs font-mono font-semibold text-white mb-2">Kinetic Drag Gestures:</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    💡 Show an **open palm**, then close into a **fist** and move your hand around the camera frame. The sphere node will follow your hand coordinates in real-time. Open your hand to drop the node!
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
