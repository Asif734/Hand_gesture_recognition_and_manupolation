/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { GestureId, GestureDefinition } from "../types";
import {
  Compass,
  ArrowRightLeft,
  Tv,
  Maximize2,
  Sparkles,
  Layers,
  ChevronRight,
  Hand
} from "lucide-react";

interface GestureLegendProps {
  activeGestureId: GestureId | null;
}

const GESTURE_DEFS: GestureDefinition[] = [
  {
    id: "MOVE_LEFT",
    name: "Move Left",
    description: "Swipe open hand from center to left",
    actionDetails: "Changes virtual browser tabs to the left.",
    category: "navigation",
  },
  {
    id: "MOVE_RIGHT",
    name: "Move Right",
    description: "Swipe open hand from center to right",
    actionDetails: "Changes virtual browser tabs to the right.",
    category: "navigation",
  },
  {
    id: "MOVE_UP",
    name: "Move Up",
    description: "Point index finger upward or move palm upward",
    actionDetails: "Scrolls the virtual page content upwards.",
    category: "navigation",
  },
  {
    id: "MOVE_DOWN",
    name: "Move Down",
    description: "Point index finger downward or move palm downward",
    actionDetails: "Scrolls the virtual page content downwards.",
    category: "navigation",
  },
  {
    id: "DETECT_FACE",
    name: "Detect My Face",
    description: "Make Call action (thumb and pinky extended)",
    actionDetails: "Simulates face scanning and unlocks secure user profile.",
    category: "utility",
  },
  {
    id: "FOLLOW_OBJECT",
    name: "Follow the Object",
    description: "Hold palm, make a fist (Hold), then drag",
    actionDetails: "Grabs and drags active playground physics components.",
    category: "utility",
  },
  {
    id: "STOP_CONTINUE",
    name: "Stop & Continue",
    description: "Show a thumbs-up and hold for 1 second",
    actionDetails: "Plays/Pauses auto-scrolling slide shows in gallery.",
    category: "media",
  },
  {
    id: "RETURN_MAIN",
    name: "Return to Main Position",
    description: "Rotate index finger in a small circle",
    actionDetails: "Resets zoom multipliers and scroll position offsets.",
    category: "utility",
  },
  {
    id: "START_RECORD",
    name: "Start Record Video",
    description: "Hold 1 second 'OK' sign",
    actionDetails: "Launches virtual video recorder stream.",
    category: "media",
  },
  {
    id: "PAUSE_VIDEO",
    name: "Pause Video",
    description: "Make a fist and hold for 1 second",
    actionDetails: "Halts current active video recording.",
    category: "media",
  },
  {
    id: "END_RECORD",
    name: "End Record Video",
    description: "Make a victory sign and keep 2 seconds",
    actionDetails: "Saves video and exports file archive to catalog.",
    category: "media",
  },
  {
    id: "ZOOM_IN",
    name: "Zoom In",
    description: "Pinch fingers, then open them outward",
    actionDetails: "Magnifies simulated webpage layout coordinates.",
    category: "zoom",
  },
  {
    id: "ZOOM_OUT",
    name: "Zoom Out",
    description: "Open fingers, then pinch them together",
    actionDetails: "Reduces scale/zoom multiplier of webpage viewport.",
    category: "zoom",
  },
];

export default function GestureLegend({ activeGestureId }: GestureLegendProps) {
  const [selectedCategory, setSelectedCategory] = useState<"all" | "navigation" | "media" | "utility" | "zoom">("all");

  const filteredDefs = GESTURE_DEFS.filter(
    (def) => selectedCategory === "all" || def.category === selectedCategory
  );

  const getCategoryColor = (category: string, active: boolean) => {
    if (active) {
      switch (category) {
        case "navigation":
          return "border-emerald-500 bg-emerald-950/20 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.35)]";
        case "media":
          return "border-rose-500 bg-rose-950/20 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.35)]";
        case "utility":
          return "border-purple-500 bg-purple-950/20 text-purple-300 shadow-[0_0_15px_rgba(168,85,247,0.35)]";
        case "zoom":
          return "border-cyan-500 bg-cyan-950/20 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.35)]";
        default:
          return "border-slate-400 bg-slate-800 text-white";
      }
    } else {
      switch (category) {
        case "navigation":
          return "border-slate-800/80 bg-slate-900/35 hover:border-slate-700 hover:bg-slate-900/60 text-slate-300";
        case "media":
          return "border-slate-800/80 bg-slate-900/35 hover:border-slate-700 hover:bg-slate-900/60 text-slate-300";
        case "utility":
          return "border-slate-800/80 bg-slate-900/35 hover:border-slate-700 hover:bg-slate-900/60 text-slate-300";
        case "zoom":
          return "border-slate-800/80 bg-slate-900/35 hover:border-slate-700 hover:bg-slate-900/60 text-slate-300";
        default:
          return "border-slate-800/80 bg-slate-900/35 hover:border-slate-700 hover:bg-slate-900/60 text-slate-300";
      }
    }
  };

  const getCategoryBadge = (category: string) => {
    switch (category) {
      case "navigation":
        return <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">Navigation</span>;
      case "media":
        return <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400">Media Stream</span>;
      case "utility":
        return <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400">Utility</span>;
      case "zoom":
        return <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">View Zoom</span>;
      default:
        return null;
    }
  };

  // Renders beautiful CSS-only visual hand shapes or emoji icons representing the gesture posture
  const getGestureIcon = (id: GestureId) => {
    switch (id) {
      case "MOVE_LEFT":
        return "🫲";
      case "MOVE_RIGHT":
        return "🫱";
      case "MOVE_UP":
        return "☝️";
      case "MOVE_DOWN":
        return "👇";
      case "DETECT_FACE":
        return "🤙";
      case "FOLLOW_OBJECT":
        return "✊";
      case "STOP_CONTINUE":
        return "👍";
      case "RETURN_MAIN":
        return "🔄";
      case "START_RECORD":
        return "👌";
      case "PAUSE_VIDEO":
        return "✊";
      case "END_RECORD":
        return "✌️";
      case "ZOOM_IN":
        return "🤏";
      case "ZOOM_OUT":
        return "👐";
      default:
        return "🖐️";
    }
  };

  return (
    <div className="flex flex-col h-[520px] rounded-3xl bg-zinc-900/40 border border-white/5 p-6 shadow-2xl">
      {/* Title & Description */}
      <div className="mb-5">
        <h2 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-400 animate-pulse" />
          GESTURE LIBRARY & TAXONOMY
        </h2>
        <p className="text-[10px] text-zinc-500 mt-1 font-sans uppercase tracking-wider">
          Physical hand motions mapped to custom browser and recorder interactions.
        </p>
      </div>

      {/* Filter Category Chips */}
      <div className="flex flex-wrap gap-1.5 mb-5 border-b border-white/5 pb-4 select-none">
        {[
          { key: "all", label: "All", icon: <Layers className="h-3 w-3" /> },
          { key: "navigation", label: "Navigation", icon: <Compass className="h-3 w-3" /> },
          { key: "media", label: "Media & Video", icon: <Tv className="h-3 w-3" /> },
          { key: "utility", label: "Utility", icon: <Sparkles className="h-3 w-3" /> },
          { key: "zoom", label: "Zoom Scale", icon: <Maximize2 className="h-3 w-3" /> },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setSelectedCategory(item.key as any)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[9px] font-mono uppercase tracking-wider border cursor-pointer transition-all ${
              selectedCategory === item.key
                ? "bg-black border-cyan-500/30 text-cyan-400 shadow-md font-bold scale-95"
                : "bg-zinc-900/20 border-transparent text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Grid of Gestures */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 scrollbar-thin">
        {filteredDefs.map((def) => {
          const isActive = activeGestureId === def.id;
          return (
            <div
              key={def.id}
              className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-300 ${getCategoryColor(
                def.category,
                isActive
              )}`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center text-xl shrink-0 select-none transition-transform duration-300 border border-white/5 ${
                    isActive ? "scale-110 bg-black rotate-3 shadow-[0_0_8px_rgba(6,182,212,0.2)]" : "bg-black"
                  }`}
                >
                  {getGestureIcon(def.id)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-mono font-bold text-xs text-zinc-100 truncate uppercase tracking-wider">
                      {def.name}
                    </h3>
                    {getCategoryBadge(def.category)}
                  </div>
                  <p className="text-zinc-500 font-sans text-[10px] mt-0.5 leading-relaxed truncate">
                    {def.description}
                  </p>
                </div>
              </div>

              {/* Action output Details */}
              <div className="text-right pl-3 font-mono max-w-[140px] hidden sm:block">
                <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-normal block">
                  {def.actionDetails}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
