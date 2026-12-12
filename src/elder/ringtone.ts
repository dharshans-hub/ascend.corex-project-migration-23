// Phone sounds made with the Web Audio API (no audio files). Browser-only: call from effects and event handlers.

let shared: AudioContext | null = null;

function isAudioCtor(value: unknown): value is new () => AudioContext {
  return typeof value === "function";
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = [
    Reflect.get(window, "AudioContext"),
    Reflect.get(window, "webkitAudioContext"),
  ].find(isAudioCtor);
  if (!Ctor) return null;
  try {
    shared ??= new Ctor();
    if (shared.state === "suspended") void shared.resume();
    return shared;
  } catch {
    return null;
  }
}

function tone(
  ctx: AudioContext,
  out: AudioNode,
  freqs: number[],
  start: number,
  seconds: number,
  volume: number,
): void {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.setValueAtTime(volume, start + seconds - 0.03);
  gain.gain.linearRampToValueAtTime(0, start + seconds);
  gain.connect(out);
  for (const f of freqs) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = f;
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }
}

/** Loops a "ring-ring … pause" ringback tone until the returned function is called. */
export function startRingtone(): () => void {
  const ctx = audio();
  if (!ctx) return () => {};
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const burst = () => {
    const at = ctx.currentTime + 0.05;
    tone(ctx, master, [400, 450], at, 0.4, 0.12);
    tone(ctx, master, [400, 450], at + 0.6, 0.4, 0.12);
  };
  burst();
  const id = window.setInterval(burst, 3000);
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(id);
    try {
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.disconnect();
    } catch {
      // Already disconnected.
    }
  };
}

/** Three short beeps: the sound of a call being cut. */
export function playDisconnectBeep(): void {
  const ctx = audio();
  if (!ctx) return;
  const at = ctx.currentTime + 0.03;
  for (let i = 0; i < 3; i++) tone(ctx, ctx.destination, [480], at + i * 0.25, 0.15, 0.15);
}
