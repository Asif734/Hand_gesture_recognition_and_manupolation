/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { LogEntry, GestureId } from "../types";
import { Terminal, Trash2, Zap, AlertTriangle, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface GestureTimelineProps {
  logs: LogEntry[];
  clearLogs: () => void;
  onSequenceMatched: (sequenceName: string, actionDescription: string, colorClass: string) => void;
}

export default function GestureTimeline({ logs, clearLogs, onSequenceMatched }: GestureTimelineProps) {
  const [activeSequence, setActiveSequence] = useState<GestureId[]>([]);
  const [matchedCombo, setMatchedCombo] = useState<{ name: string; desc: string; color: string } | null>(null);

  // Buffer to store recent gestures for complex sequence combo matching
  useEffect(() => {
    if (logs.length === 0) {
      setActiveSequence([]);
      return;
    }

    const latestGesture = logs[0].gestureId;
    
    // Add to current sequence and keep only last 3 gestures
    setActiveSequence((prev) => {
      const nextSeq = [latestGesture, ...prev].slice(0, 3);
      checkForCombos(nextSeq);
      return nextSeq;
    });
  }, [logs]);

  const checkForCombos = (seq: GestureId[]) => {
    if (seq.length < 2) return;

    // Combo 1: Double Swipe Left (MOVE_LEFT -> MOVE_LEFT)
    if (seq[0] === "MOVE_LEFT" && seq[1] === "MOVE_LEFT") {
      triggerCombo(
        "Super Quick Rewind",
        "Navigated to first tab of the browser automatically",
        "text-cyan-400 bg-cyan-950/20 border-cyan-800"
      );
      return;
    }

    // Combo 2: Double Swipe Right (MOVE_RIGHT -> MOVE_RIGHT)
    if (seq[0] === "MOVE_RIGHT" && seq[1] === "MOVE_RIGHT") {
      triggerCombo(
        "Super Fast Forward",
        "Navigated to last tab of the browser automatically",
        "text-cyan-400 bg-cyan-950/20 border-cyan-800"
      );
      return;
    }

    // Combo 3: Point Up then Down (MOVE_UP -> MOVE_DOWN)
    if (seq[0] === "MOVE_DOWN" && seq[1] === "MOVE_UP") {
      triggerCombo(
        "Quick Web Scan",
        "Simulated continuous scroll down and up of content viewport",
        "text-emerald-400 bg-emerald-950/20 border-emerald-800"
      );
      return;
    }

    // Combo 4: Pause and then Detect Face (PAUSE_VIDEO -> DETECT_FACE)
    if (seq[0] === "DETECT_FACE" && seq[1] === "PAUSE_VIDEO") {
      triggerCombo(
        "Secure Biometric Lock",
        "Encryption module activated; locking current navigation tab",
        "text-purple-400 bg-purple-950/20 border-purple-800"
      );
      return;
    }

    // Combo 5: Double Reset Circle (RETURN_MAIN -> RETURN_MAIN)
    if (seq[0] === "RETURN_MAIN" && seq[1] === "RETURN_MAIN") {
      triggerCombo(
        "Hyper Reset Engine",
        "Cleared all custom configuration logs and active streams",
        "text-red-400 bg-red-950/20 border-red-800"
      );
      return;
    }
  };

  const triggerCombo = (name: string, desc: string, style: string) => {
    // Clear the active sequence to prevent immediate double-triggering
    setActiveSequence([]);
    setMatchedCombo({ name, desc, color: style });
    onSequenceMatched(name, desc, style.split(" ")[0]);

    setTimeout(() => {
      setMatchedCombo(null);
    }, 4000);
  };

  const getEmojiForGesture = (id: GestureId) => {
    switch (id) {
      case "MOVE_LEFT": return "🫲";
      case "MOVE_RIGHT": return "🫱";
      case "MOVE_UP": return "☝️";
      case "MOVE_DOWN": return "👇";
      case "DETECT_FACE": return "🤙";
      case "FOLLOW_OBJECT": return "✊";
      case "STOP_CONTINUE": return "👍";
      case "RETURN_MAIN": return "🔄";
      case "START_RECORD": return "👌";
      case "PAUSE_VIDEO": return "✊";
      case "END_RECORD": return "✌️";
      case "ZOOM_IN": return "🤏";
      case "ZOOM_OUT": return "👐";
      default: return "🖐️";
    }
  };

  return (
    <div className="flex flex-col h-[280px] rounded-3xl bg-zinc-900/40 border border-white/5 p-5 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-cyan-400 animate-pulse" />
          <h2 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
            Active Telemetry Logger
          </h2>
        </div>
        <button
          onClick={clearLogs}
          disabled={logs.length === 0}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black hover:bg-zinc-900 border border-white/5 text-zinc-500 hover:text-zinc-300 transition-all cursor-pointer text-[9px] font-mono uppercase tracking-wider disabled:opacity-20 disabled:cursor-not-allowed"
          title="Wipe action logs"
        >
          <Trash2 className="h-3 w-3" />
          Clear
        </button>
      </div>

      {/* Sequence Combo Showcase */}
      <div className="mb-4 bg-black/60 rounded-2xl p-3 border border-white/5 shrink-0">
        <div className="flex justify-between items-center text-[9px] font-mono text-zinc-500 mb-2 tracking-wider">
          <span>COMBO DETECTOR CHAIN (LAST 3 ACTIONS)</span>
          <span className="text-cyan-400 flex items-center gap-1 animate-pulse font-bold">
            <Zap className="h-2.5 w-2.5" /> Complex Matcher Active
          </span>
        </div>

        {/* Combo output / Chain visualizer */}
        <AnimatePresence mode="wait">
          {matchedCombo ? (
            <motion.div
              key="combo-alert"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs ${matchedCombo.color}`}
            >
              <Zap className="h-4 w-4 animate-bounce" />
              <div>
                <span className="font-mono font-bold uppercase tracking-wider block">
                  SEQUENCE UNLOCKED: {matchedCombo.name}
                </span>
                <span className="text-[9px] font-mono text-zinc-400 block mt-0.5 uppercase tracking-wide">
                  {matchedCombo.desc}
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="chain-view"
              className="flex items-center gap-2 h-7"
            >
              {activeSequence.length === 0 ? (
                <span className="text-zinc-600 font-mono text-[9px] uppercase tracking-wider italic">
                  Awaiting sequential hand actions...
                </span>
              ) : (
                <div className="flex items-center gap-1.5">
                  {activeSequence.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 border border-white/5 font-mono text-[9px] text-zinc-300 uppercase tracking-wider">
                        <span>{getEmojiForGesture(item)}</span>
                        <span>{item.replace("_", " ")}</span>
                      </div>
                      {idx < activeSequence.length - 1 && (
                        <span className="text-zinc-700 text-xs font-mono">──&gt;</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Terminal logs list */}
      <div className="flex-1 overflow-y-auto font-mono text-[9px] space-y-1.5 pr-1 scrollbar-thin">
        {logs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-zinc-600 text-[9px] uppercase tracking-wider italic">
            Telemetry buffer is currently empty. Execute gestures to log feeds.
          </div>
        ) : (
          logs.map((log) => (
            <div
              key={log.id}
              className="flex items-start justify-between py-1 px-2 rounded hover:bg-black border border-transparent hover:border-white/5 transition-all"
            >
              <div className="flex items-start gap-2.5 min-w-0 tracking-wide uppercase">
                <span className="text-zinc-600 shrink-0 select-none">[{log.timestamp}]</span>
                <span className={`font-bold shrink-0 ${log.handSide === "Right" ? "text-cyan-400" : "text-rose-400"}`}>
                  ({log.handSide})
                </span>
                <span className="text-zinc-300 font-bold shrink-0">
                  {getEmojiForGesture(log.gestureId)} {log.gestureName}:
                </span>
                <span className="text-zinc-400 truncate tracking-normal normal-case">{log.actionExecuted}</span>
              </div>
              <div className="text-zinc-500 shrink-0 font-bold ml-2">
                CONF: {Math.round(log.confidence * 100)}%
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
