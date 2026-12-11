import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT) || 3000;

// Shared universal Timer State synchronized across all devices
interface TimerState {
  durationSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  isPaused: boolean;
  isExpired: boolean;
  targetEndTime: number | null;
  overtimeSeconds: number;
  lastUpdatedAt: number;
  updatedAt: number;
  eventTitle: string;
}

const STATE_FILE = path.join(process.cwd(), "timer-state.json");

function loadState(): TimerState | null {
  try {
    if (!fs.existsSync(STATE_FILE)) return null;
    const state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) as TimerState;
    if (!state || typeof state !== 'object' || typeof state.isRunning !== 'boolean') return null;
    // State files created before updatedAt existed use their last action time.
    state.updatedAt = Number.isFinite(state.updatedAt)
      ? state.updatedAt
      : Number.isFinite(state.lastUpdatedAt) ? state.lastUpdatedAt : 0;
    if (!state.isRunning) state.targetEndTime = null;
    return state;
  } catch {
    return null;
  }
}

function saveState(state: TimerState): void {
  // Each worker needs its own temporary file so their writes cannot interleave.
  const tempFile = `${STATE_FILE}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    fs.writeFileSync(tempFile, JSON.stringify(state), "utf8");
    fs.renameSync(tempFile, STATE_FILE);
  } catch (error) {
    console.error("Failed to save timer state:", error);
    try { fs.unlinkSync(tempFile); } catch {}
  }
}

const defaultTimerState: TimerState = {
  durationSeconds: 600,
  remainingSeconds: 600,
  isRunning: false,
  isPaused: false,
  isExpired: false,
  targetEndTime: null,
  overtimeSeconds: 0,
  lastUpdatedAt: Date.now(),
  updatedAt: Date.now(),
  eventTitle: 'Kingdom Kreativez Krafts Stage Session',
};

let timerState: TimerState = loadState() ?? defaultTimerState;

function refreshStateFromFile(): void {
  const latestState = loadState();
  if (latestState && latestState.updatedAt > timerState.updatedAt) timerState = latestState;
}

// Connected SSE clients for instantaneous real-time sync across all devices
interface SSEClient {
  id: string;
  res: express.Response;
}
let clients: SSEClient[] = [];

function computeLiveState(): TimerState {
  const now = Date.now();
  if (timerState.isRunning && timerState.targetEndTime) {
    const diffMs = timerState.targetEndTime - now;
    const remaining = Math.max(0, Math.ceil(diffMs / 1000));
    if (remaining <= 0) {
      const overtime = Math.max(1, Math.floor(Math.abs(diffMs) / 1000));
      return {
        ...timerState,
        remainingSeconds: 0,
        isExpired: true,
        overtimeSeconds: overtime,
        lastUpdatedAt: now,
      };
    } else {
      return {
        ...timerState,
        remainingSeconds: remaining,
        isExpired: false,
        overtimeSeconds: 0,
        lastUpdatedAt: now,
      };
    }
  }
  return timerState;
}

function broadcastState() {
  const data = JSON.stringify(computeLiveState());
  clients.forEach((c) => {
    try {
      c.res.write(`data: ${data}\n\n`);
    } catch {}
  });
}

// REST Endpoints
app.get('/api/timer', (_req, res) => {
  refreshStateFromFile();
  res.json(computeLiveState());
});

app.post('/api/timer/action', (req, res) => {
  refreshStateFromFile();
  const { action, payload, clientUpdatedAt } = req.body;
  const now = Date.now();

  if (action === 'start') {
    const currentRemaining =
      timerState.remainingSeconds > 0 ? timerState.remainingSeconds : timerState.durationSeconds;
    timerState.remainingSeconds = currentRemaining;
    timerState.targetEndTime = now + currentRemaining * 1000;
    timerState.isRunning = true;
    timerState.isPaused = false;
    timerState.isExpired = false;
    timerState.overtimeSeconds = 0;
  } else if (action === 'pause') {
    const live = computeLiveState();
    timerState.remainingSeconds = live.remainingSeconds;
    timerState.overtimeSeconds = live.overtimeSeconds;
    timerState.isExpired = live.isExpired;
    timerState.isRunning = false;
    timerState.isPaused = true;
    timerState.targetEndTime = null;
  } else if (action === 'reset') {
    // When director resets, it resets all devices to the new time
    timerState.remainingSeconds = timerState.durationSeconds;
    timerState.isRunning = false;
    timerState.isPaused = false;
    timerState.isExpired = false;
    timerState.targetEndTime = null;
    timerState.overtimeSeconds = 0;
  } else if (action === 'setDuration') {
    const duration = Math.max(1, Number(payload?.durationSeconds) || 600);
    timerState.durationSeconds = duration;
    timerState.remainingSeconds = duration;
    timerState.isRunning = false;
    timerState.isPaused = false;
    timerState.isExpired = false;
    timerState.targetEndTime = null;
    timerState.overtimeSeconds = 0;
    if (payload?.eventTitle !== undefined) {
      timerState.eventTitle = payload.eventTitle;
    }
  } else if (action === 'addSeconds') {
    const secondsToAdd = Number(payload?.seconds) || 0;
    const live = computeLiveState();
    const newRemaining = Math.max(0, live.remainingSeconds + secondsToAdd);
    timerState.remainingSeconds = newRemaining;
    if (timerState.isRunning) {
      timerState.targetEndTime = now + newRemaining * 1000;
    }
    timerState.isExpired = newRemaining <= 0;
  } else if (action === 'setEventTitle') {
    if (payload?.eventTitle !== undefined) {
      timerState.eventTitle = payload.eventTitle;
    }
  }

  timerState.lastUpdatedAt = now;
  timerState.updatedAt = Math.max(
    now,
    timerState.updatedAt + 1,
    Number.isFinite(clientUpdatedAt) ? clientUpdatedAt + 1 : 0,
  );
  saveState(timerState);
  broadcastState();
  res.json(computeLiveState());
});

// SSE endpoint: all viewer devices on phones, laptops, TVs stay synchronized
app.get('/api/timer/events', (_req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = Math.random().toString(36).substring(2, 9);
  const client: SSEClient = { id: clientId, res };
  clients.push(client);

  refreshStateFromFile();
  res.write(`data: ${JSON.stringify(computeLiveState())}\n\n`);

  _req.on('close', () => {
    clients = clients.filter((c) => c.id !== clientId);
  });
});

// Pick up changes made by other workers and send them to this worker's SSE clients.
setInterval(() => {
  if (clients.length === 0) return;
  refreshStateFromFile();
  broadcastState();
}, 1000);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
