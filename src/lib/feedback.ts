/** Synthesised sound and haptics. No audio files; everything is generated on demand. */

let ctx: AudioContext | null = null;
const settings = { sound: false, haptics: true };

export function configureFeedback(s: { sound: boolean; haptics: boolean }) {
  settings.sound = s.sound;
  settings.haptics = s.haptics;
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function haptic(pattern: number | number[]) {
  if (!settings.haptics || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* unsupported */
  }
}

/** A soft water-drop tick whose pitch follows the level. */
export function tick(level: number) {
  haptic(6);
  if (!settings.sound) return;
  tone(260 + level * 5.2, 0, 0.09, 0.05);
}

export function drop() {
  haptic(12);
  if (!settings.sound) return;
  tone(520, 0, 0.18, 0.08);
  tone(330, 0.05, 0.28, 0.06);
}

export function press() {
  haptic(10);
  if (!settings.sound) return;
  tone(410, 0, 0.07, 0.04, "triangle");
}

export function chime() {
  haptic([30, 60, 30]);
  if (!settings.sound) return;
  tone(523.25, 0, 1.4, 0.09);
  tone(659.25, 0.18, 1.5, 0.08);
  tone(783.99, 0.36, 1.9, 0.07);
}

export function softChime() {
  haptic(20);
  if (!settings.sound) return;
  tone(440, 0, 1.2, 0.06);
  tone(554.37, 0.2, 1.4, 0.05);
}
