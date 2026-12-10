import React from 'react';
import { formatCountdown } from '../utils/time';
import { TimerState, TimerSettings } from '../types/timer';
import { AlertTriangle } from 'lucide-react';

interface CountdownDisplayProps {
  timerState: TimerState;
  settings: TimerSettings;
  isTwoMinuteWarning: boolean;
  isPreviewTwoMinBlink?: boolean;
  isPreviewTimeUp?: boolean;
}

export const CountdownDisplay: React.FC<CountdownDisplayProps> = ({
  timerState,
  settings,
  isTwoMinuteWarning,
  isPreviewTwoMinBlink = false,
  isPreviewTimeUp = false,
}) => {
  const isTimeUp = isPreviewTimeUp || timerState.isExpired || timerState.remainingSeconds <= 0;
  const isBlinking = !isTimeUp && (isTwoMinuteWarning || isPreviewTwoMinBlink);

  const countdown = formatCountdown(timerState.remainingSeconds);
  // When time is up, overtime keeps counting the time
  const overtimeCount = isPreviewTimeUp && timerState.overtimeSeconds === 0 ? 15 : timerState.overtimeSeconds;
  const overtime = formatCountdown(overtimeCount);

  // Determine animation class for 2-minute red-white-black cycle
  let blinkAnimationClass = '';
  if (isBlinking) {
    if (settings.blinkSpeed === 'fast') {
      blinkAnimationClass = 'animate-tri-color-fast';
    } else if (settings.blinkSpeed === 'smooth') {
      blinkAnimationClass = 'animate-tri-color-smooth';
    } else {
      blinkAnimationClass = 'animate-tri-color-blink';
    }
  }

  // --- 1. FULL-SCREEN "TIME IS UP" DISPLAY ---
  // TIME IS UP is very large and bold, with negative small counting time below it!
  if (isTimeUp) {
    return (
      <div className="relative z-10 flex flex-col items-center justify-center w-full h-full text-center px-4 py-6 select-none">
        {/* Optional Event Title */}
        {settings.eventTitle && (
          <div className="mb-4 sm:mb-8 px-4 py-1.5 rounded-full bg-black/30 border border-white/20 text-white/90 text-xs sm:text-sm font-semibold max-w-xl truncate backdrop-blur-sm">
            {settings.eventTitle}
          </div>
        )}

        {/* 1. "TIME IS UP" - VERY LARGE AND BOLD */}
        <h1
          className="font-black text-white uppercase tracking-tight leading-none drop-shadow-2xl select-none"
          style={{
            fontSize: 'clamp(4.5rem, 19vw, 20rem)',
            textShadow: '0 15px 50px rgba(0,0,0,0.65)',
          }}
        >
          TIME IS UP
        </h1>

        {/* 2. SMALL NEGATIVE COUNTING TIME (-00:01, -00:15, etc.) */}
        <div className="mt-6 sm:mt-12 flex flex-col items-center justify-center">
          <div
            className="font-mono-numbers font-bold tracking-tight text-white drop-shadow-md tabular-nums px-4 py-1.5 rounded-2xl bg-black/30 border border-white/20 backdrop-blur-sm"
            style={{
              fontSize: 'clamp(1.75rem, 5vw, 3.5rem)',
            }}
          >
            -{overtime.timeString}
          </div>
          <span className="text-[10px] sm:text-xs md:text-sm uppercase tracking-[0.25em] text-white/75 font-semibold mt-2">
            Overtime Elapsed
          </span>
        </div>
      </div>
    );
  }

  // --- 2. COUNTDOWN DISPLAY (NORMAL OR 2-MINUTE BLINKING) ---
  return (
    <div className="relative z-10 flex flex-col items-center justify-center w-full h-full text-center px-3 sm:px-6">
      {/* 2-Minute Warning Banner (shown when blinking) */}
      {isBlinking && (
        <div className="mb-3 sm:mb-6 inline-flex items-center gap-2 px-4 py-1.5 sm:px-5 sm:py-2 rounded-full font-extrabold text-xs sm:text-sm md:text-base tracking-widest uppercase shadow-xl transition-all duration-300 border border-current">
          <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 animate-bounce" />
          <span>2 MINUTES REMAINING — CONCLUDE SOON</span>
        </div>
      )}

      {/* Optional Event Title */}
      {settings.eventTitle && !isBlinking && (
        <div className="mb-2 sm:mb-4 px-4 py-1 rounded-full bg-zinc-900/60 border border-zinc-800 text-zinc-300 text-xs sm:text-sm md:text-base font-medium max-w-xl truncate">
          {settings.eventTitle}
        </div>
      )}

      {/* Main Countdown Digits */}
      <div
        className={`font-mono-numbers font-black tracking-tight leading-none select-none transition-all duration-200 tabular-nums ${
          isBlinking
            ? '' /* Colors are controlled by the tri-color blink class on container */
            : timerState.isRunning
            ? 'text-white drop-shadow-[0_0_35px_rgba(255,255,255,0.2)]'
            : timerState.isPaused
            ? 'text-amber-300 drop-shadow-[0_0_25px_rgba(251,191,36,0.25)]'
            : 'text-zinc-200'
        }`}
        style={{
          fontSize: 'clamp(4rem, 20vw, 24rem)',
        }}
      >
        {countdown.timeString}
      </div>

      {/* Time Units Indicators (Hours : Minutes : Seconds) */}
      <div className="flex items-center justify-center gap-6 sm:gap-14 md:gap-24 mt-2 sm:mt-4 text-[10px] sm:text-xs md:text-sm font-semibold tracking-[0.25em] uppercase opacity-75">
        {countdown.hasHours && <span>Hours</span>}
        <span>Minutes</span>
        <span>Seconds</span>
      </div>

      {/* State Badge when Paused */}
      {timerState.isPaused && !isBlinking && (
        <div className="mt-4 sm:mt-6 px-3 py-1 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs sm:text-sm font-semibold tracking-wider uppercase animate-pulse">
          Paused
        </div>
      )}
    </div>
  );
};
