export type AppMode = 'viewer' | 'controller';

export type BlinkSpeed = 'normal' | 'fast' | 'smooth';

export interface TimerSettings {
  eventTitle: string;
  soundEnabled: boolean;
  volume: number;
  blinkSpeed: BlinkSpeed;
  logoPosition: 'top-right' | 'top-left';
  customLogoUrl: string | null;
  eatTimeFormat: '12h' | '24h';
  showProgressBar: boolean;
  countOvertime: boolean;
}

export interface TimerState {
  durationSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  isPaused: boolean;
  isExpired: boolean;
  targetEndTime: number | null; // Milliseconds timestamp
  lastUpdatedAt: number;
  updatedAt: number; // Changes only when an action changes the shared timer.
  overtimeSeconds: number;
}

export interface SyncMessage {
  type: 'SYNC_STATE' | 'ACTION_START' | 'ACTION_PAUSE' | 'ACTION_RESET' | 'ACTION_SET_TIME' | 'ACTION_ADD_TIME' | 'ACTION_UPDATE_SETTINGS';
  payload?: Partial<TimerState> | Partial<TimerSettings> | { seconds: number };
  timestamp: number;
  senderId: string;
}
