import React, { useState, useEffect } from 'react';
import { TimerState, TimerSettings } from '../types/timer';
import { formatCountdown } from '../utils/time';
import { playClickSound, playTwoMinuteWarning, playTimeIsUpAlarm } from '../utils/audio';
import {
  Play,
  Pause,
  Check,
  Copy,
  ExternalLink,
  Tv,
  Sliders,
  Clock,
  X,
  Plus,
  Minus,
  Eye,
  EyeOff,
  Zap,
} from 'lucide-react';

interface TimerSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  timerState: TimerState;
  settings: TimerSettings;
  viewerUrl: string;
  onStart: () => void;
  onPause: () => void;
  onReset?: () => void;
  onSetDuration: (seconds: number) => void;
  onAddSeconds: (seconds: number) => void;
  onUpdateSettings: (newSettings: Partial<TimerSettings>) => void;
  isPreviewTwoMinBlink: boolean;
  setIsPreviewTwoMinBlink: (val: boolean) => void;
  isPreviewTimeUp: boolean;
  setIsPreviewTimeUp: (val: boolean) => void;
}

export const TimerSetupModal: React.FC<TimerSetupModalProps> = ({
  isOpen,
  onClose,
  timerState,
  settings,
  viewerUrl,
  onStart,
  onPause,
  onSetDuration,
  onAddSeconds,
  onUpdateSettings,
  isPreviewTwoMinBlink,
  setIsPreviewTwoMinBlink,
  isPreviewTimeUp,
  setIsPreviewTimeUp,
}) => {
  // Custom inputs (Hours, Minutes, Seconds)
  const [hours, setHours] = useState<number>(() => Math.floor(timerState.durationSeconds / 3600));
  const [minutes, setMinutes] = useState<number>(() => Math.floor((timerState.durationSeconds % 3600) / 60));
  const [seconds, setSeconds] = useState<number>(() => timerState.durationSeconds % 60);

  // Copy notification state
  const [copiedViewer, setCopiedViewer] = useState(false);

  // Allow user to hide the links section since they only need one viewer link
  const [showLinksSection, setShowLinksSection] = useState(true);

  // Sync inputs when modal opens or duration changes
  useEffect(() => {
    if (isOpen) {
      setHours(Math.floor(timerState.durationSeconds / 3600));
      setMinutes(Math.floor((timerState.durationSeconds % 3600) / 60));
      setSeconds(timerState.durationSeconds % 60);
    }
  }, [isOpen, timerState.durationSeconds]);

  if (!isOpen) return null;

  // Automatically sets and resets the time on all devices immediately
  const applyAndSyncTime = (h: number, m: number, s: number) => {
    playClickSound();
    const safeH = Math.max(0, Number(h) || 0);
    const safeM = Math.max(0, Math.min(59, Number(m) || 0));
    const safeS = Math.max(0, Math.min(59, Number(s) || 0));
    const total = Math.max(1, safeH * 3600 + safeM * 60 + safeS);
    setHours(safeH);
    setMinutes(safeM);
    setSeconds(safeS);
    // Immediately broadcasts and resets all connected devices to this new time
    onSetDuration(total);
  };

  const copyViewerLink = async () => {
    try {
      await navigator.clipboard.writeText(viewerUrl);
      setCopiedViewer(true);
      setTimeout(() => setCopiedViewer(false), 2000);
    } catch {}
  };

  const presets = [
    { label: '1 min', seconds: 60 },
    { label: '2 min', seconds: 120, highlight: true, note: 'Blink test' },
    { label: '3 min', seconds: 180 },
    { label: '5 min', seconds: 300 },
    { label: '10 min', seconds: 600 },
    { label: '15 min', seconds: 900 },
    { label: '20 min', seconds: 1200 },
    { label: '30 min', seconds: 1800 },
    { label: '45 min', seconds: 2700 },
    { label: '60 min', seconds: 3600 },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl text-zinc-100 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/90 bg-zinc-900/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
                <span>Stage Director Controller</span>
              </h2>
              <p className="text-xs text-zinc-400">
                Any time set automatically resets and synchronizes across all devices viewing.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            title="Close / Return to full screen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* 1. CURRENT TIMER STATUS & PLAY/PAUSE */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="text-xs text-zinc-400 uppercase tracking-wider font-semibold">
                Current Time:
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-black text-amber-300">
                {formatCountdown(timerState.remainingSeconds).timeString}
              </div>
              <span
                className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                  timerState.isRunning
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 animate-pulse'
                    : timerState.isPaused
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {timerState.isRunning ? 'Running' : timerState.isPaused ? 'Paused' : 'Ready'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {timerState.isRunning ? (
                <button
                  onClick={() => {
                    playClickSound();
                    onPause();
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 font-black text-xs uppercase tracking-wider transition-colors cursor-pointer shadow-md"
                >
                  <Pause className="w-4 h-4 fill-current" />
                  <span>Pause Timer</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    playClickSound();
                    onStart();
                  }}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-black text-xs uppercase tracking-wider transition-colors cursor-pointer shadow-md"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{timerState.isPaused ? 'Resume Timer' : 'Start Timer'}</span>
                </button>
              )}
            </div>
          </div>

          {/* 2. INSTANT TIME SETTER (AUTOMATICALLY RESETS ALL DEVICES IMMEDIATELY) */}
          <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/90 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>Set Timer (Auto-resets on all screens)</span>
              </label>
              <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                <span>Quick adjust:</span>
                <button
                  onClick={() => applyAndSyncTime(hours, minutes + 1, seconds)}
                  className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono font-bold cursor-pointer"
                  title="Add 1 minute and sync immediately"
                >
                  +1m
                </button>
                <button
                  onClick={() => applyAndSyncTime(hours, Math.max(0, minutes - 1), seconds)}
                  className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono font-bold cursor-pointer"
                  title="Subtract 1 minute and sync immediately"
                >
                  -1m
                </button>
                <button
                  onClick={() => applyAndSyncTime(hours, minutes + 5, seconds)}
                  className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono font-bold cursor-pointer"
                  title="Add 5 minutes and sync immediately"
                >
                  +5m
                </button>
              </div>
            </div>

            {/* Steppers: Hours, Minutes, Seconds */}
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 py-2">
              {/* Hours */}
              <div className="flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-zinc-400 mb-1">Hours</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => applyAndSyncTime(Math.max(0, hours - 1), minutes, seconds)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    value={hours}
                    onChange={(e) => applyAndSyncTime(parseInt(e.target.value) || 0, minutes, seconds)}
                    className="w-16 sm:w-20 py-2 text-center text-xl sm:text-2xl font-mono font-black bg-zinc-950 border border-zinc-700 rounded-xl text-white focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    onClick={() => applyAndSyncTime(hours + 1, minutes, seconds)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <span className="text-2xl sm:text-3xl font-bold text-zinc-600 mt-5">:</span>

              {/* Minutes */}
              <div className="flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-zinc-400 mb-1">Minutes</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => applyAndSyncTime(hours, Math.max(0, minutes - 1), seconds)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={minutes}
                    onChange={(e) => applyAndSyncTime(hours, parseInt(e.target.value) || 0, seconds)}
                    className="w-16 sm:w-20 py-2 text-center text-xl sm:text-2xl font-mono font-black bg-zinc-950 border border-amber-500/70 rounded-xl text-amber-300 focus:border-amber-400 focus:outline-none shadow-sm"
                  />
                  <button
                    onClick={() => applyAndSyncTime(hours, Math.min(59, minutes + 1), seconds)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <span className="text-2xl sm:text-3xl font-bold text-zinc-600 mt-5">:</span>

              {/* Seconds */}
              <div className="flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-zinc-400 mb-1">Seconds</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => applyAndSyncTime(hours, minutes, Math.max(0, seconds - 1))}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={seconds}
                    onChange={(e) => applyAndSyncTime(hours, minutes, parseInt(e.target.value) || 0)}
                    className="w-16 sm:w-20 py-2 text-center text-xl sm:text-2xl font-mono font-black bg-zinc-950 border border-zinc-700 rounded-xl text-white focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    onClick={() => applyAndSyncTime(hours, minutes, Math.min(59, seconds + 1))}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Auto-Sync Indicator & Quick Launch */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800 text-xs">
              <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
                <Zap className="w-4 h-4 text-emerald-400 animate-pulse" />
                <span>Every change automatically resets and syncs on all devices live.</span>
              </div>
              <button
                onClick={() => {
                  onStart();
                  onClose();
                }}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 text-xs font-bold uppercase tracking-wider transition-all shadow cursor-pointer flex items-center gap-1 ml-auto"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Now</span>
              </button>
            </div>

            {/* Presets Grid */}
            <div className="pt-2 border-t border-zinc-800/80">
              <div className="text-[11px] text-zinc-400 mb-2">Click any preset to instantly apply and reset all devices:</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {presets.map((p) => {
                  const isCurrent = timerState.durationSeconds === p.seconds;
                  return (
                    <button
                      key={p.seconds}
                      onClick={() => {
                        applyAndSyncTime(
                          Math.floor(p.seconds / 3600),
                          Math.floor((p.seconds % 3600) / 60),
                          p.seconds % 60
                        );
                      }}
                      className={`py-2 px-2.5 rounded-lg text-center text-xs font-bold border transition-all cursor-pointer ${
                        p.highlight
                          ? isCurrent
                            ? 'bg-red-500/30 border-red-500 text-white ring-2 ring-red-400'
                            : 'bg-red-950/40 border-red-800/80 text-red-300 hover:bg-red-900/50'
                          : isCurrent
                          ? 'bg-amber-500/20 border-amber-500 text-amber-300 ring-1 ring-amber-400'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div>{p.label}</div>
                      {p.note && <div className="text-[9px] font-normal text-red-300 mt-0.5">{p.note}</div>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. SINGLE PERMANENT VIEWER LINK (CAN BE COLLAPSED/HIDDEN) */}
          <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tv className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Single Viewer Link
                </span>
                <span className="text-[10px] text-zinc-400 hidden sm:inline">
                  (Syncs all screens & phones live)
                </span>
              </div>

              {/* Hide / Show Link Toggle */}
              <button
                onClick={() => setShowLinksSection(!showLinksSection)}
                className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700"
              >
                {showLinksSection ? (
                  <>
                    <EyeOff className="w-3 h-3" />
                    <span>Hide Link</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" />
                    <span>Show Viewer Link</span>
                  </>
                )}
              </button>
            </div>

            {showLinksSection && (
              <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/30 space-y-2">
                <div className="text-[11px] text-zinc-400">
                  Open this link on all TVs, projectors, or phones. Whenever you set or adjust time, all screens instantly reset and sync together.
                </div>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={viewerUrl}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-200 select-all"
                  />
                  <button
                    onClick={copyViewerLink}
                    className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs uppercase tracking-wider transition-colors shrink-0 cursor-pointer"
                  >
                    {copiedViewer ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedViewer ? 'Copied!' : 'Copy Link'}</span>
                  </button>
                  <a
                    href={viewerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors shrink-0"
                    title="Open viewer"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* 4. INSTANT TESTS FOR REQUESTED STAGE BEHAVIORS */}
          <div className="p-3.5 rounded-xl bg-zinc-900/40 border border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400 font-medium">Stage Preview Tests:</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  playClickSound();
                  setIsPreviewTwoMinBlink(!isPreviewTwoMinBlink);
                  if (isPreviewTimeUp) setIsPreviewTimeUp(false);
                }}
                className={`px-3 py-1.5 rounded-lg font-bold uppercase text-[11px] tracking-wider transition-all cursor-pointer border ${
                  isPreviewTwoMinBlink
                    ? 'bg-red-600 text-white border-red-500'
                    : 'bg-zinc-900 text-red-300 border-red-900/60 hover:bg-zinc-800'
                }`}
              >
                {isPreviewTwoMinBlink ? 'Stop 2-Min Blink' : 'Test 2-Min Blink (Red/White/Black)'}
              </button>

              <button
                onClick={() => {
                  playClickSound();
                  setIsPreviewTimeUp(!isPreviewTimeUp);
                  if (isPreviewTwoMinBlink) setIsPreviewTwoMinBlink(false);
                }}
                className={`px-3 py-1.5 rounded-lg font-bold uppercase text-[11px] tracking-wider transition-all cursor-pointer border ${
                  isPreviewTimeUp
                    ? 'bg-red-700 text-white border-white'
                    : 'bg-zinc-900 text-white border-zinc-700 hover:bg-zinc-800'
                }`}
              >
                {isPreviewTimeUp ? 'Exit Time Is Up' : 'Test "TIME IS UP" Full Screen'}
              </button>
            </div>
          </div>

          {/* 5. TITLE & SOUND CONTROLS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="text-zinc-400 font-semibold">Event / Session Title</label>
              <input
                type="text"
                value={settings.eventTitle}
                onChange={(e) => onUpdateSettings({ eventTitle: e.target.value })}
                placeholder="e.g. Kingdom Kreativez Krafts Keynote"
                className="w-full px-3 py-1.5 bg-zinc-900 border border-zinc-700 rounded-lg text-white"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-zinc-400 font-semibold">Sound Warning Chimes</label>
                <button
                  onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                  className="cursor-pointer text-zinc-300"
                >
                  {settings.soundEnabled ? (
                    <span className="text-emerald-400 font-bold">Enabled</span>
                  ) : (
                    <span className="text-zinc-500">Muted</span>
                  )}
                </button>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => playTwoMinuteWarning(settings.volume)}
                  className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-300 cursor-pointer"
                >
                  Test 2-Min Tone
                </button>
                <button
                  onClick={() => playTimeIsUpAlarm(settings.volume)}
                  className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-300 cursor-pointer"
                >
                  Test Finish Tone
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800/90 bg-zinc-900/80 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-zinc-400 hidden sm:inline">
            Press <kbd className="px-1 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">S</kbd> to reopen anytime.
          </span>

          <button
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-zinc-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg cursor-pointer ml-auto"
          >
            Done & View Full Screen
          </button>
        </div>
      </div>
    </div>
  );
};
