import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TimerState, TimerSettings, AppMode, SyncMessage } from './types/timer';
import { KingdomLogo } from './components/KingdomLogo';
import { EastAfricanClock } from './components/EastAfricanClock';
import { CountdownDisplay } from './components/CountdownDisplay';
import { TimerSetupModal } from './components/TimerSetupModal';
import { playTwoMinuteWarning, playTimeIsUpAlarm, playClickSound } from './utils/audio';
import {
  Maximize,
  Minimize,
  Sliders,
  Tv,
  Volume2,
  VolumeX,
  Clock,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';

const STORAGE_KEY_STATE = 'kingdom_kreativez_timer_state_v1';
const STORAGE_KEY_SETTINGS = 'kingdom_kreativez_timer_settings_v1';
const SYNC_CHANNEL_NAME = 'kingdom_kreativez_timer_sync_v1';

const DEFAULT_SETTINGS: TimerSettings = {
  eventTitle: 'Kingdom Kreativez Krafts Stage Session',
  soundEnabled: true,
  volume: 0.85,
  blinkSpeed: 'normal',
  logoPosition: 'top-right',
  customLogoUrl: null,
  eatTimeFormat: '12h',
  showProgressBar: true,
  countOvertime: true,
};

const DEFAULT_STATE: TimerState = {
  durationSeconds: 600, // 10 minutes default
  remainingSeconds: 600,
  isRunning: false,
  isPaused: false,
  isExpired: false,
  targetEndTime: null,
  lastUpdatedAt: Date.now(),
  updatedAt: 0,
  overtimeSeconds: 0,
};

export default function App() {
  // Determine mode from the URL or the timer subdomain.
  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'viewer' || window.location.hostname.startsWith('timer.')) {
        return 'viewer';
      }
    }
    return 'controller';
  });

  // Settings
  const [settings, setSettings] = useState<TimerSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_SETTINGS;
  });

  // Timer State
  const [timerState, setTimerState] = useState<TimerState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_STATE);
      // The server is authoritative after a reload; old optimistic actions are not.
      if (saved) return { ...DEFAULT_STATE, ...JSON.parse(saved), updatedAt: 0 };
    } catch {}
    return DEFAULT_STATE;
  });

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Set Timer Modal state: open by default if in controller mode on load so user can set time immediately,
  // then can be closed/removed once they set the time or get the links!
  const [isSetupModalOpen, setIsSetupModalOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      // In viewer mode, start with modal closed
      if (params.get('mode') === 'viewer' || window.location.hostname.startsWith('timer.')) {
        return false;
      }
      // In controller mode, start open so they can easily set the timer
      return true;
    }
    return false;
  });

  // Simulation / Preview states for instant testing of the requested behaviors
  const [isPreviewTwoMinBlink, setIsPreviewTwoMinBlink] = useState(false);
  const [isPreviewTimeUp, setIsPreviewTimeUp] = useState(false);

  // Auto-hide controls in Viewer mode after mouse inactivity
  const [showViewerOverlay, setShowViewerOverlay] = useState(true);
  const mouseTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Ref to track if 2-min warning chime was already played in current cycle
  const hasPlayedTwoMinWarningRef = useRef(false);
  const hasPlayedTimeUpAlarmRef = useRef(false);

  // When previewing "Time Is Up", simulate counting time up
  useEffect(() => {
    if (!isPreviewTimeUp) return;
    const interval = setInterval(() => {
      setTimerState((prev) => ({
        ...prev,
        overtimeSeconds: prev.overtimeSeconds + 1,
      }));
    }, 1000);
    return () => clearInterval(interval);
  }, [isPreviewTimeUp]);

  // Wake lock ref to keep screen awake during presentations
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  // Broadcast channel for instantaneous cross-tab synchronization
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const instanceIdRef = useRef(`client_${Math.random().toString(36).substring(2, 9)}`);
  const lastActionAtRef = useRef(0);
  const latestUpdatedAtRef = useRef(timerState.updatedAt ?? 0);

  const applyIncomingState = useCallback((data: Partial<TimerState> & { eventTitle?: string }) => {
    if (!Number.isFinite(data.updatedAt)) return;
    const updatedAt = data.updatedAt!;
    if (updatedAt < lastActionAtRef.current || updatedAt < latestUpdatedAtRef.current) return;

    latestUpdatedAtRef.current = updatedAt;
    const { eventTitle, ...incomingState } = data;
    setTimerState((prev) => updatedAt < (prev.updatedAt ?? 0)
      ? prev
      : { ...prev, ...incomingState, updatedAt });
    if (eventTitle) setSettings((prev) => ({ ...prev, eventTitle }));
  }, []);

  const markLocalAction = (now: number) => {
    const updatedAt = Math.max(now, latestUpdatedAtRef.current + 1, lastActionAtRef.current + 1);
    lastActionAtRef.current = updatedAt;
    latestUpdatedAtRef.current = updatedAt;
    return updatedAt;
  };

  // Generate URLs for Viewer and Set Links
  const baseUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const viewerUrl = `${baseUrl}?mode=viewer`;
  const controllerUrl = `${baseUrl}?mode=controller`;

  // -------------------------------------------------------------
  // Wake Lock Setup (prevent phone/laptop screen sleeping)
  // -------------------------------------------------------------
  useEffect(() => {
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          wakeLockRef.current = await navigator.wakeLock.request('screen');
        }
      } catch {
        // wakeLock not supported
      }
    };

    if (timerState.isRunning) {
      requestWakeLock();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && timerState.isRunning) {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [timerState.isRunning]);

  // -------------------------------------------------------------
  // BroadcastChannel Setup for Multi-Tab Sync
  // -------------------------------------------------------------
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        broadcastChannelRef.current = channel;

        channel.onmessage = (event: MessageEvent<SyncMessage>) => {
          const { type, payload, senderId } = event.data;
          if (senderId === instanceIdRef.current) return;

          if (type === 'SYNC_STATE' && payload) {
            applyIncomingState(payload as Partial<TimerState>);
          } else if (type === 'ACTION_UPDATE_SETTINGS' && payload) {
            setSettings((prev) => ({ ...prev, ...(payload as Partial<TimerSettings>) }));
          }
        };
      }
    } catch {}

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_STATE && e.newValue) {
        try {
          const newState = JSON.parse(e.newValue);
          applyIncomingState(newState);
        } catch {}
      } else if (e.key === STORAGE_KEY_SETTINGS && e.newValue) {
        try {
          const newSettings = JSON.parse(e.newValue);
          setSettings((prev) => ({ ...prev, ...newSettings }));
        } catch {}
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
    };
  }, [applyIncomingState]);

  // -------------------------------------------------------------
  // Multi-Device Server-Sent Events (SSE) Synchronization
  // Ensures ALL phones, laptops, and TV screens stay 100% in sync
  // -------------------------------------------------------------
  useEffect(() => {
    // 1. Initial sync fetch
    fetch('/api/timer')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) applyIncomingState(data);
      })
      .catch(() => {});

    // 2. Real-time Server-Sent Events (SSE)
    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/timer/events');
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data) applyIncomingState(data);
        } catch {}
      };
    } catch {}

    // 3. Fallback polling
    const pollInterval = setInterval(() => {
      fetch('/api/timer')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) applyIncomingState(data);
        })
        .catch(() => {});
    }, 2000);

    return () => {
      if (eventSource) eventSource.close();
      clearInterval(pollInterval);
    };
  }, [applyIncomingState]);

  // Dispatch action to server so ALL devices on the network sync
  const sendServerAction = (action: string, clientUpdatedAt: number, payload?: Record<string, unknown>) => {
    fetch('/api/timer/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload, clientUpdatedAt }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (data) applyIncomingState(data); })
      .catch(() => {});
  };

  // Broadcast state helper
  const broadcastState = useCallback((stateToBroadcast: TimerState) => {
    try {
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(stateToBroadcast));
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'SYNC_STATE',
          payload: stateToBroadcast,
          timestamp: Date.now(),
          senderId: instanceIdRef.current,
        });
      }
    } catch {}
  }, []);

  // Broadcast settings helper
  const broadcastSettings = useCallback((settingsToBroadcast: TimerSettings) => {
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settingsToBroadcast));
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'ACTION_UPDATE_SETTINGS',
          payload: settingsToBroadcast,
          timestamp: Date.now(),
          senderId: instanceIdRef.current,
        });
      }
    } catch {}
  }, []);

  // -------------------------------------------------------------
  // Countdown Ticking Engine
  // -------------------------------------------------------------
  useEffect(() => {
    if (!timerState.isRunning || !timerState.targetEndTime) {
      return;
    }

    const interval = setInterval(() => {
      if (latestUpdatedAtRef.current > (timerState.updatedAt ?? 0)) return;
      const now = Date.now();
      const diffMs = timerState.targetEndTime! - now;
      const remaining = Math.max(0, Math.ceil(diffMs / 1000));

      if (remaining <= 0) {
        // Timer reached ZERO: "TIME IS UP" - keep counting the time
        const isFreshExpiry = !timerState.isExpired;
        const overtime = Math.max(1, Math.floor(Math.abs(diffMs) / 1000));

        setTimerState((prev) => {
          if (!prev.isRunning || prev.targetEndTime !== timerState.targetEndTime) return prev;
          return {
            ...prev,
            remainingSeconds: 0,
            isExpired: true,
            overtimeSeconds: overtime,
            lastUpdatedAt: now,
          };
        });

        if (isFreshExpiry && !hasPlayedTimeUpAlarmRef.current) {
          hasPlayedTimeUpAlarmRef.current = true;
          if (settings.soundEnabled) {
            playTimeIsUpAlarm(settings.volume);
          }
        }
      } else {
        setTimerState((prev) => {
          if (!prev.isRunning || prev.targetEndTime !== timerState.targetEndTime) return prev;
          return { ...prev, remainingSeconds: remaining, lastUpdatedAt: now };
        });

        // Check for 2-Minute threshold trigger:
        // "once it reaches 2min it can blick red and white and black"
        if (remaining <= 120 && !hasPlayedTwoMinWarningRef.current) {
          hasPlayedTwoMinWarningRef.current = true;
          if (settings.soundEnabled) {
            playTwoMinuteWarning(settings.volume);
          }
        }
      }
    }, 250);

    return () => clearInterval(interval);
  }, [timerState.isRunning, timerState.targetEndTime, timerState.isExpired, settings.soundEnabled, settings.volume]);

  // -------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------
  const handleStart = () => {
    const now = Date.now();
    const updatedAt = markLocalAction(now);
    const currentRemaining = timerState.remainingSeconds > 0 ? timerState.remainingSeconds : timerState.durationSeconds;
    const targetEnd = now + currentRemaining * 1000;

    if (currentRemaining > 120) {
      hasPlayedTwoMinWarningRef.current = false;
    }
    hasPlayedTimeUpAlarmRef.current = false;

    const nextState: TimerState = {
      ...timerState,
      remainingSeconds: currentRemaining,
      targetEndTime: targetEnd,
      isRunning: true,
      isPaused: false,
      isExpired: false,
      overtimeSeconds: 0,
      lastUpdatedAt: now,
      updatedAt,
    };

    setTimerState(nextState);
    broadcastState(nextState);
    sendServerAction('start', updatedAt);
  };

  const handlePause = () => {
    const now = Date.now();
    const updatedAt = markLocalAction(now);
    const remaining = timerState.targetEndTime
      ? Math.max(0, Math.ceil((timerState.targetEndTime - now) / 1000))
      : timerState.remainingSeconds;

    const nextState: TimerState = {
      ...timerState,
      remainingSeconds: remaining,
      isRunning: false,
      isPaused: true,
      targetEndTime: null,
      lastUpdatedAt: now,
      updatedAt,
    };

    setTimerState(nextState);
    broadcastState(nextState);
    sendServerAction('pause', updatedAt);
  };

  const handleReset = () => {
    hasPlayedTwoMinWarningRef.current = false;
    hasPlayedTimeUpAlarmRef.current = false;
    setIsPreviewTwoMinBlink(false);
    setIsPreviewTimeUp(false);
    const now = Date.now();
    const updatedAt = markLocalAction(now);

    const nextState: TimerState = {
      ...timerState,
      remainingSeconds: timerState.durationSeconds,
      isRunning: false,
      isPaused: false,
      isExpired: false,
      overtimeSeconds: 0,
      targetEndTime: null,
      lastUpdatedAt: now,
      updatedAt,
    };

    setTimerState(nextState);
    broadcastState(nextState);
    sendServerAction('reset', updatedAt);
  };

  const handleSetDuration = (seconds: number) => {
    hasPlayedTwoMinWarningRef.current = false;
    hasPlayedTimeUpAlarmRef.current = false;
    setIsPreviewTwoMinBlink(false);
    setIsPreviewTimeUp(false);

    const now = Date.now();
    const updatedAt = markLocalAction(now);

    const nextState: TimerState = {
      ...timerState,
      durationSeconds: seconds,
      remainingSeconds: seconds,
      isRunning: false,
      isPaused: false,
      targetEndTime: null,
      isExpired: false,
      overtimeSeconds: 0,
      lastUpdatedAt: now,
      updatedAt,
    };

    setTimerState(nextState);
    broadcastState(nextState);
    sendServerAction('setDuration', updatedAt, { durationSeconds: seconds, eventTitle: settings.eventTitle });
  };

  const handleAddSeconds = (seconds: number) => {
    const currentRemaining = timerState.remainingSeconds;
    const newRemaining = Math.max(0, currentRemaining + seconds);
    const now = Date.now();
    const updatedAt = markLocalAction(now);
    const targetEnd = timerState.isRunning ? now + newRemaining * 1000 : null;

    if (newRemaining > 120) {
      hasPlayedTwoMinWarningRef.current = false;
    }
    if (newRemaining > 0) {
      hasPlayedTimeUpAlarmRef.current = false;
    }

    const nextState: TimerState = {
      ...timerState,
      remainingSeconds: newRemaining,
      targetEndTime: targetEnd,
      isExpired: newRemaining <= 0,
      lastUpdatedAt: now,
      updatedAt,
    };

    setTimerState(nextState);
    broadcastState(nextState);
    sendServerAction('addSeconds', updatedAt, { seconds });
  };

  const handleUpdateSettings = (partial: Partial<TimerSettings>) => {
    const updated = { ...settings, ...partial };
    setSettings(updated);
    broadcastSettings(updated);
  };

  // Fullscreen Toggle
  const toggleFullscreen = () => {
    playClickSound();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFSChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFSChange);
    return () => document.removeEventListener('fullscreenchange', handleFSChange);
  }, []);

  // Keyboard Shortcuts:
  // Space -> Start/Pause, R -> Reset, F -> Fullscreen, S -> Open Set Timer Modal, Esc -> Close Modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'Escape' && isSetupModalOpen) {
        setIsSetupModalOpen(false);
      } else if (mode !== 'viewer') {
        // Controller-only keyboard shortcuts
        if (e.code === 'Space') {
          e.preventDefault();
          if (timerState.isRunning) {
            handlePause();
          } else {
            handleStart();
          }
        } else if (e.key === 'r' || e.key === 'R') {
          handleReset();
        } else if (e.key === 's' || e.key === 'S') {
          setIsSetupModalOpen((prev) => !prev);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, timerState.isRunning, timerState.remainingSeconds, timerState.durationSeconds, isSetupModalOpen]);

  // Viewer mode auto-hide controls on mouse idle
  useEffect(() => {
    if (mode !== 'viewer') return;

    const handleMouseMove = () => {
      setShowViewerOverlay(true);
      if (mouseTimerRef.current) clearTimeout(mouseTimerRef.current);
      mouseTimerRef.current = setTimeout(() => {
        setShowViewerOverlay(false);
      }, 3000);
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (mouseTimerRef.current) clearTimeout(mouseTimerRef.current);
    };
  }, [mode]);

  // Determine current active visual stage state
  const isTimeUp = isPreviewTimeUp || timerState.isExpired || timerState.remainingSeconds <= 0;
  // 2-minute warning triggers when remaining time is <= 120s and > 0, and timer is running (or preview is on)
  const isTwoMinuteWarning =
    !isTimeUp &&
    ((timerState.remainingSeconds <= 120 && timerState.remainingSeconds > 0 && timerState.isRunning) ||
      isPreviewTwoMinBlink);

  // Background styling & tri-color blinking logic:
  // 1. Time is Up: full-screen red background with white writings
  // 2. 2-Min warning: blinking Red, White, and Black animation!
  // 3. Normal: Deep dark theater background
  let backgroundClasses = 'bg-[#050507] text-white';

  if (isTimeUp) {
    backgroundClasses = 'bg-red-600 animate-time-up-bg text-white';
  } else if (isTwoMinuteWarning) {
    if (settings.blinkSpeed === 'fast') {
      backgroundClasses = 'animate-tri-color-fast';
    } else if (settings.blinkSpeed === 'smooth') {
      backgroundClasses = 'animate-tri-color-smooth';
    } else {
      backgroundClasses = 'animate-tri-color-blink';
    }
  }

  // Progress percentage (0 to 100)
  const progressPercent = Math.min(
    100,
    Math.max(0, ((timerState.durationSeconds - timerState.remainingSeconds) / timerState.durationSeconds) * 100)
  );

  return (
    <div
      className={`relative flex flex-col w-screen min-h-screen select-none overflow-hidden transition-colors duration-300 ${backgroundClasses}`}
      style={{ minHeight: '100dvh' }}
    >
      {/* Top subtle progress bar */}
      {settings.showProgressBar && !isTimeUp && (
        <div className="absolute top-0 left-0 right-0 h-1 sm:h-1.5 bg-white/10 z-30">
          <div
            className={`h-full transition-all duration-300 ${
              isTwoMinuteWarning ? 'bg-current' : 'bg-gradient-to-r from-amber-400 to-red-500'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TOP BAR: KINGDOM KREATIVEZ KRAFTS LOGO & MINIMAL STATUS       */}
      {/* ------------------------------------------------------------- */}
      <header className="relative z-20 w-full px-3 sm:px-8 py-3 sm:py-5 flex items-center justify-between pointer-events-none">
        {/* Left Side: Full Screen button on viewer mode, or Logo if top-left */}
        <div className="pointer-events-auto flex items-center gap-2">
          {mode === 'viewer' ? (
            <button
              onClick={toggleFullscreen}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full backdrop-blur-md transition-all duration-300 shadow-lg cursor-pointer text-xs font-bold ${
                isTimeUp
                  ? 'bg-black/50 border border-white/20 text-white hover:bg-black/70'
                  : isTwoMinuteWarning
                  ? 'bg-black/70 border border-current text-current'
                  : 'bg-zinc-900/85 border border-zinc-800 text-zinc-200 hover:text-white hover:bg-zinc-800'
              } ${!showViewerOverlay ? 'opacity-0 hover:opacity-100' : 'opacity-100'}`}
              title="Toggle Full Screen (F)"
            >
              {isFullscreen ? (
                <>
                  <Minimize className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">Exit Full Screen</span>
                </>
              ) : (
                <>
                  <Maximize className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">Full Screen</span>
                </>
              )}
            </button>
          ) : settings.logoPosition === 'top-left' ? (
            <KingdomLogo
              customLogoUrl={settings.customLogoUrl}
              isBlinking={isTwoMinuteWarning}
              isTimeUp={isTimeUp}
              onClick={() => setIsSetupModalOpen(true)}
            />
          ) : (
            /* Minimal Stage Director Status Badge */
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900/70 border border-zinc-800/80 backdrop-blur-md text-xs text-zinc-400 select-none shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              <span className="font-semibold text-zinc-300 tracking-wide text-[11px] sm:text-xs">Stage Director</span>
            </div>
          )}
        </div>

        {/* Right Side: Kingdom Kreativez Krafts Logo (default top-right) */}
        <div className="pointer-events-auto">
          {settings.logoPosition === 'top-right' ? (
            <KingdomLogo
              customLogoUrl={settings.customLogoUrl}
              isBlinking={isTwoMinuteWarning}
              isTimeUp={isTimeUp}
              onClick={() => {
                if (mode !== 'viewer') setIsSetupModalOpen(true);
              }}
            />
          ) : mode !== 'viewer' ? (
            /* Minimal Stage Director Status Badge when logo is on top-left */
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900/70 border border-zinc-800/80 backdrop-blur-md text-xs text-zinc-400 select-none shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              <span className="font-semibold text-zinc-300 tracking-wide text-[11px] sm:text-xs">Stage Director</span>
            </div>
          ) : null}
        </div>
      </header>

      {/* ------------------------------------------------------------- */}
      {/* MAIN VIEWPORT: GIANT FULL-SCREEN COUNTDOWN DISPLAY            */}
      {/* ------------------------------------------------------------- */}
      <main className="relative z-10 flex-1 flex items-center justify-center w-full px-2">
        <CountdownDisplay
          timerState={timerState}
          settings={settings}
          isTwoMinuteWarning={isTwoMinuteWarning}
          isPreviewTwoMinBlink={isPreviewTwoMinBlink}
          isPreviewTimeUp={isPreviewTimeUp}
        />
      </main>

      {/* ------------------------------------------------------------- */}
      {/* BOTTOM BAR: REAL EAST AFRICAN TIME & SET TIMER CONTROLS       */}
      {/* ------------------------------------------------------------- */}
      <footer className="relative z-20 w-full px-3 sm:px-8 py-3 sm:py-5 flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
        {/* Pinned Bottom-Left: Real East African Time Clock */}
        <div className="pointer-events-auto">
          <EastAfricanClock
            format24h={settings.eatTimeFormat === '24h'}
            onToggleFormat={() => {
              playClickSound();
              handleUpdateSettings({
                eatTimeFormat: settings.eatTimeFormat === '12h' ? '24h' : '12h',
              });
            }}
            isBlinking={isTwoMinuteWarning}
            isTimeUp={isTimeUp}
          />
        </div>

        {/* Bottom Right: Thumb-friendly Set Timer & Controls (Controller mode only) */}
        {mode !== 'viewer' && (
          <div
            className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full backdrop-blur-md transition-all duration-300 shadow-2xl ${
              isTimeUp
                ? 'bg-black/60 border border-white/20 text-white'
                : isTwoMinuteWarning
                ? 'bg-black/80 border border-current text-current'
                : 'bg-zinc-900/90 hover:bg-zinc-900/95 border border-zinc-800 text-zinc-300 shadow-amber-500/5'
            }`}
          >
            {/* Main "SET TIMER" Button */}
            <button
              onClick={() => {
                playClickSound();
                setIsSetupModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-zinc-950 font-black text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
              title="Set countdown duration and stage links (or press 'S')"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Set Timer</span>
            </button>

            <div className="h-4 w-px bg-white/10 mx-0.5" />

            {/* Quick Play/Pause */}
            {timerState.isRunning ? (
              <button
                onClick={() => {
                  playClickSound();
                  handlePause();
                }}
                className="p-1.5 sm:p-2 rounded-full hover:bg-zinc-800 text-amber-400 active:scale-90 transition-all cursor-pointer"
                title="Pause (Space)"
              >
                <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
              </button>
            ) : (
              <button
                onClick={() => {
                  playClickSound();
                  handleStart();
                }}
                className="p-1.5 sm:p-2 rounded-full hover:bg-zinc-800 text-emerald-400 active:scale-90 transition-all cursor-pointer"
                title="Start (Space)"
              >
                <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
              </button>
            )}

            {/* Quick Reset */}
            <button
              onClick={() => {
                playClickSound();
                handleReset();
              }}
              className="p-1.5 sm:p-2 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 active:scale-90 transition-all cursor-pointer"
              title="Reset to set time (R)"
            >
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            {/* Sound Toggle */}
            <button
              onClick={() => {
                playClickSound();
                handleUpdateSettings({ soundEnabled: !settings.soundEnabled });
              }}
              className="p-1.5 sm:p-2 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 active:scale-90 transition-all cursor-pointer"
              title={settings.soundEnabled ? 'Mute sound alerts' : 'Enable sound alerts'}
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-500" />
              )}
            </button>

            {/* Fullscreen Button */}
            <button
              onClick={toggleFullscreen}
              className="p-1.5 sm:p-2 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 active:scale-90 transition-all cursor-pointer"
              title="Toggle Fullscreen (F)"
            >
              {isFullscreen ? (
                <Minimize className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Maximize className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
          </div>
        )}
      </footer>

      {/* ------------------------------------------------------------- */}
      {/* TIMER SETUP & STAGE LINKS MODAL (Opens on demand / on set link) */}
      {/* ------------------------------------------------------------- */}
      <TimerSetupModal
        isOpen={isSetupModalOpen}
        onClose={() => setIsSetupModalOpen(false)}
        timerState={timerState}
        settings={settings}
        viewerUrl={viewerUrl}
        onStart={handleStart}
        onPause={handlePause}
        onReset={handleReset}
        onSetDuration={handleSetDuration}
        onAddSeconds={handleAddSeconds}
        onUpdateSettings={handleUpdateSettings}
        isPreviewTwoMinBlink={isPreviewTwoMinBlink}
        setIsPreviewTwoMinBlink={setIsPreviewTwoMinBlink}
        isPreviewTimeUp={isPreviewTimeUp}
        setIsPreviewTimeUp={setIsPreviewTimeUp}
      />
    </div>
  );
}
