// The mutable game state and how a new or saved game is created.
import { isStage, maxHpForLevel, newQuest, type Quest } from "./rules";
import type {
  Dialogue,
  Enemy,
  EnemyKind,
  Floater,
  Mode,
  Particle,
  Pickup,
  Player,
  Projectile,
  Sfx,
  Toast,
} from "./types";
import { PLAYER_START, SPAWNS, WORLD_H, WORLD_W, type ZoneId } from "./world";

export const SAVE_KEY = "wadi-crystals-save-v1";

export interface SaveData {
  v: 1;
  x: number;
  y: number;
  hp: number;
  level: number;
  xp: number;
  coins: number;
  potions: number;
  stage: Quest["stage"];
  herbs: number[];
  kills: number;
  totalKills: number;
  played: number;
}

export interface GameState {
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  pickups: Pickup[];
  particles: Particle[];
  floaters: Floater[];
  toasts: Toast[];
  banner: { text: string; ttl: number } | null;
  dialogue: Dialogue | null;
  quest: Quest;
  mode: Mode;
  cam: { x: number; y: number };
  /** Visible world size, set by the game loop from the canvas size. */
  view: { w: number; h: number };
  time: number;
  played: number;
  totalKills: number;
  shake: number;
  sfx: Sfx[];
  saveTimer: number;
  winTimer: number;
  zone: ZoneId;
  bossActive: boolean;
  nextId: number;
}

const ENEMY_STATS: Record<EnemyKind, { hp: number; r: number }> = {
  slime: { hp: 24, r: 12 },
  skeleton: { hp: 46, r: 12 },
  spirit: { hp: 38, r: 12 },
  boss: { hp: 420, r: 26 },
};

function num(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
}

/** Validates data read from storage; anything malformed is treated as no save. */
export function parseSave(raw: unknown): SaveData | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r["v"] !== 1 || !isStage(r["stage"]) || r["stage"] === "won") return null;
  const x = num(r["x"], 0, WORLD_W);
  const y = num(r["y"], 0, WORLD_H);
  const level = num(r["level"], 1, 20);
  const xp = num(r["xp"], 0, 1e6);
  const coins = num(r["coins"], 0, 1e6);
  const potions = num(r["potions"], 0, 999);
  const hp = num(r["hp"], 1, 1e4);
  const kills = num(r["kills"], 0, 99);
  const totalKills = num(r["totalKills"], 0, 1e6);
  const played = num(r["played"], 0, 1e8);
  const herbsRaw = r["herbs"];
  if (
    x === null ||
    y === null ||
    level === null ||
    xp === null ||
    coins === null ||
    potions === null ||
    hp === null ||
    kills === null ||
    totalKills === null ||
    played === null ||
    !Array.isArray(herbsRaw)
  ) {
    return null;
  }
  const herbs = [...new Set(herbsRaw.filter((h): h is number => Number.isInteger(h) && h >= 0 && h < 5))];
  return {
    v: 1,
    x,
    y,
    hp: Math.min(hp, maxHpForLevel(Math.floor(level))),
    level: Math.floor(level),
    xp,
    coins: Math.floor(coins),
    potions: Math.floor(potions),
    stage: r["stage"],
    herbs,
    kills,
    totalKills,
    played,
  };
}

export function toSave(s: GameState): SaveData {
  const p = s.player;
  return {
    v: 1,
    x: Math.round(p.x),
    y: Math.round(p.y),
    hp: Math.max(1, Math.round(p.hp)),
    level: p.level,
    xp: p.xp,
    coins: p.coins,
    potions: p.potions,
    stage: s.quest.stage,
    herbs: [...s.quest.herbs],
    kills: s.quest.kills,
    totalKills: s.totalKills,
    played: Math.round(s.played),
  };
}

export function loadSave(): SaveData | null {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    return raw ? parseSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeSave(s: GameState): void {
  if (s.quest.stage === "won" || s.player.hp <= 0) return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(toSave(s)));
  } catch {
    // Storage can be full or blocked; the game keeps running without saving.
  }
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Nothing to clear.
  }
}

function makeEnemy(id: number, kind: EnemyKind, x: number, y: number): Enemy {
  const st = ENEMY_STATS[kind];
  return {
    id,
    kind,
    x,
    y,
    homeX: x,
    homeY: y,
    hp: st.hp,
    maxHp: st.hp,
    r: st.r,
    alive: true,
    respawn: 0,
    flash: 0,
    t: (id * 1.37) % 6,
    kx: 0,
    ky: 0,
    lastSwing: -1,
    wanderX: x,
    wanderY: y,
    wanderT: 0,
    state: "idle",
    timer: 0,
    cd1: 2.5,
    cd2: 4,
    dx: 0,
    dy: 1,
    faceLeft: false,
  };
}

export function newGame(save: SaveData | null): GameState {
  const quest: Quest = save ? { stage: save.stage, herbs: [...save.herbs], kills: save.kills } : newQuest();
  const player: Player = {
    x: save?.x ?? PLAYER_START.x,
    y: save?.y ?? PLAYER_START.y,
    face: Math.PI / 2,
    dir: "down",
    moving: false,
    walk: 0,
    hp: save?.hp ?? maxHpForLevel(1),
    level: save?.level ?? 1,
    xp: save?.xp ?? 0,
    coins: save?.coins ?? 0,
    potions: save?.potions ?? 2,
    invuln: 0,
    attackT: 0,
    attackCd: 0,
    swingId: 0,
    kx: 0,
    ky: 0,
  };
  return {
    player,
    enemies: SPAWNS.map((sp, i) => makeEnemy(i + 1, sp.kind, sp.x, sp.y)),
    projectiles: [],
    pickups: [],
    particles: [],
    floaters: [],
    toasts: [],
    banner: null,
    dialogue: null,
    quest,
    mode: "playing",
    cam: { x: player.x - 400, y: player.y - 300 },
    view: { w: 800, h: 600 },
    time: 0,
    played: save?.played ?? 0,
    totalKills: save?.totalKills ?? 0,
    shake: 0,
    sfx: [],
    saveTimer: 0,
    winTimer: 0,
    zone: "village",
    bossActive: false,
    nextId: 1000,
  };
}
