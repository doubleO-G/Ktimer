/**
 * Utility functions for East African Time (EAT) and countdown calculations
 */

export interface EastAfricaTimeInfo {
  timeFormatted: string; // e.g. "02:45:18 PM" or "14:45:18"
  dateFormatted: string; // e.g. "Sat, Oct 24, 2026"
  fullDateString: string; // e.g. "Saturday, 24 October 2026"
  timezoneLabel: string; // "EAT (UTC+3)"
  hours: number;
  minutes: number;
  seconds: number;
}

/**
 * Returns current real East African Time (UTC+3)
 */
export function getEastAfricaTime(format24h = false): EastAfricaTimeInfo {
  const now = new Date();

  // Nairobi is in the East Africa Time zone (UTC+3, no daylight saving time)
  const timeFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Nairobi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: !format24h,
  });

  const dateFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Nairobi',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const fullDateFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Nairobi',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const parts = timeFormatter.formatToParts(now);
  let hours = 0;
  let minutes = 0;
  let seconds = 0;

  parts.forEach((p) => {
    if (p.type === 'hour') hours = parseInt(p.value, 10);
    if (p.type === 'minute') minutes = parseInt(p.value, 10);
    if (p.type === 'second') seconds = parseInt(p.value, 10);
  });

  return {
    timeFormatted: timeFormatter.format(now),
    dateFormatted: dateFormatter.format(now),
    fullDateString: fullDateFormatter.format(now),
    timezoneLabel: 'EAT (UTC+3)',
    hours,
    minutes,
    seconds,
  };
}

/**
 * Formats countdown seconds into hours, minutes, seconds breakdown
 */
export function formatCountdown(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');

  const formattedHours = pad(hours);
  const formattedMinutes = pad(minutes);
  const formattedSeconds = pad(seconds);

  const hasHours = hours > 0;
  const timeString = hasHours
    ? `${formattedHours}:${formattedMinutes}:${formattedSeconds}`
    : `${formattedMinutes}:${formattedSeconds}`;

  return {
    hours,
    minutes,
    seconds,
    formattedHours,
    formattedMinutes,
    formattedSeconds,
    hasHours,
    timeString,
  };
}

/**
 * Calculates remaining seconds until a specific target East African Time today
 */
export function getSecondsUntilEAT(targetHour: number, targetMinute: number): number {
  const now = new Date();
  
  // Format current time in EAT to get hours/minutes/seconds
  const currentEAT = getEastAfricaTime(true);
  const currentTotalSeconds = currentEAT.hours * 3600 + currentEAT.minutes * 60 + currentEAT.seconds;
  const targetTotalSeconds = targetHour * 3600 + targetMinute * 60;

  let diff = targetTotalSeconds - currentTotalSeconds;
  if (diff < 0) {
    // Target is tomorrow
    diff += 24 * 3600;
  }
  return diff;
}
