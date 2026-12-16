// Tiny WebAudio sound effects. The context is only created after a user gesture (initAudio).
import type { Sfx } from "./types";

let ctx: AudioContext | null = null;
let muted = false;

export function initAudio(): void {
  if (ctx || typeof window === "undefined") return;
  try {
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
}

export function setMuted(value: boolean): void {
  muted = value;
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  slideTo: number | null,
  delay = 0,
): void {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function play(name: Sfx): void {
  if (!ctx || muted) return;
  if (ctx.state === "suspended") void ctx.resume();
  switch (name) {
    case "swing":
      tone(520, 0.09, "triangle", 0.05, 220);
      break;
    case "hit":
      tone(220, 0.08, "square", 0.06, 110);
      break;
    case "hurt":
      tone(180, 0.2, "sawtooth", 0.08, 70);
      break;
    case "pickup":
      tone(660, 0.1, "sine", 0.07, 990);
      break;
    case "coin":
      tone(988, 0.06, "square", 0.04, null);
      tone(1319, 0.12, "square", 0.04, null, 0.06);
      break;
    case "potion":
      tone(330, 0.25, "sine", 0.08, 660);
      break;
    case "level":
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, "triangle", 0.08, null, i * 0.09));
      break;
    case "quest":
      tone(587, 0.12, "triangle", 0.07, null);
      tone(880, 0.2, "triangle", 0.07, null, 0.12);
      break;
    case "crystal":
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, "sine", 0.07, null, i * 0.1));
      break;
    case "death":
      tone(300, 0.6, "sawtooth", 0.08, 50);
      break;
    case "boss":
      tone(90, 0.5, "sawtooth", 0.09, 45);
      break;
    case "talk":
      tone(440, 0.05, "sine", 0.04, null);
      break;
    case "deny":
      tone(160, 0.14, "square", 0.05, 120);
      break;
    case "victory":
      [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, "triangle", 0.08, null, i * 0.14));
      break;
  }
}
