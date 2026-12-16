// Keyboard and touch input. Uses physical key codes so it works with an Arabic keyboard layout too.
import type { Action } from "./types";

export interface Input {
  keys: Set<string>;
  /** Virtual joystick, each axis in -1..1. */
  jx: number;
  jy: number;
  attackHeld: boolean;
  /** Actions pressed since the last frame; the update loop clears it. */
  pressed: Set<Action>;
}

export function createInput(): Input {
  return { keys: new Set(), jx: 0, jy: 0, attackHeld: false, pressed: new Set() };
}

const GAME_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyJ",
  "KeyE",
  "KeyQ",
  "KeyP",
  "Escape",
  "Enter",
]);

const ACTIONS: Record<string, Action> = {
  Space: "attack",
  KeyJ: "attack",
  Enter: "interact",
  KeyE: "interact",
  KeyQ: "potion",
  KeyP: "pause",
  Escape: "pause",
};

export function attachKeyboard(input: Input, isActive: () => boolean): () => void {
  const down = (e: KeyboardEvent) => {
    if (!GAME_KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!isActive()) return;
    // Arrows and Space must never scroll the page; Enter still activates a focused button.
    const onButton = e.target instanceof HTMLElement && e.target.closest("button") !== null;
    if (!(e.code === "Enter" && onButton)) e.preventDefault();
    input.keys.add(e.code);
    const action = ACTIONS[e.code];
    if (action && !e.repeat) input.pressed.add(action);
  };
  const up = (e: KeyboardEvent) => {
    input.keys.delete(e.code);
  };
  const blur = () => {
    input.keys.clear();
    input.attackHeld = false;
    input.jx = 0;
    input.jy = 0;
  };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", blur);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", blur);
  };
}

export function moveVector(input: Input): { x: number; y: number } {
  const k = input.keys;
  let x = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
  let y = (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0);
  if (x === 0 && y === 0) {
    x = input.jx;
    y = input.jy;
  }
  const len = Math.hypot(x, y);
  if (len < 0.15) return { x: 0, y: 0 };
  if (len > 1) return { x: x / len, y: y / len };
  return { x, y };
}

export function attackDown(input: Input): boolean {
  return input.attackHeld || input.keys.has("Space") || input.keys.has("KeyJ");
}
