// World data: zones, landmarks, spawn points and the generated scenery (trees, rocks, tufts).
import type { EnemyKind, Vec } from "./types";

export const WORLD_W = 3200;
export const WORLD_H = 2400;

export type ZoneId = "village" | "forest" | "lake" | "cave" | "hills" | "peak";
export interface Zone {
  id: ZoneId;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  base: string;
  specks: readonly string[];
  mini: string;
}

const VILLAGE: Zone = {
  id: "village",
  name: "قرية نورا",
  x: 1100,
  y: 1000,
  w: 1000,
  h: 1400,
  base: "#7cb85a",
  specks: ["#86c263", "#72ad52", "#8fca6c"],
  mini: "#86c263",
};

export const ZONES: readonly Zone[] = [
  {
    id: "cave",
    name: "الكهف الصخري",
    x: 0,
    y: 0,
    w: 1400,
    h: 1000,
    base: "#8a8478",
    specks: ["#7d776c", "#979184", "#6f6a60"],
    mini: "#8f897c",
  },
  {
    id: "hills",
    name: "التلال",
    x: 1400,
    y: 0,
    w: 600,
    h: 1000,
    base: "#8fa06a",
    specks: ["#9aa874", "#84955f", "#a09a7a"],
    mini: "#9aa874",
  },
  {
    id: "peak",
    name: "قمة الظلال",
    x: 2000,
    y: 0,
    w: 1200,
    h: 1000,
    base: "#3b3350",
    specks: ["#342c47", "#443a5c", "#2d2640"],
    mini: "#4a3f66",
  },
  {
    id: "forest",
    name: "الغابة",
    x: 0,
    y: 1000,
    w: 1100,
    h: 1400,
    base: "#4f9447",
    specks: ["#478a40", "#58a04f", "#3f7f3a"],
    mini: "#3f8a3d",
  },
  VILLAGE,
  {
    id: "lake",
    name: "شاطئ البحيرة",
    x: 2100,
    y: 1000,
    w: 1100,
    h: 1400,
    base: "#86c06a",
    specks: ["#93cb76", "#7ab55f", "#a3d184"],
    mini: "#a6cf7e",
  },
];

export function zoneAt(x: number, y: number): Zone {
  for (const z of ZONES) {
    if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z;
  }
  return VILLAGE;
}

export interface CircleOb {
  kind: "circle";
  x: number;
  y: number;
  r: number;
}
export interface RectOb {
  kind: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Obstacle = CircleOb | RectOb;

export interface Tree {
  x: number;
  y: number;
  s: number;
  variant: "oak" | "pine" | "dead";
}
export interface Rock {
  x: number;
  y: number;
  r: number;
  dark: boolean;
}
export interface House {
  x: number;
  y: number;
  w: number;
  h: number;
  roof: string;
}

// ---- Landmarks ----
export const PLAYER_START: Vec = { x: 1600, y: 1700 };
export const ELDER: Vec = { x: 1600, y: 1565 };
export const MERCHANT: Vec = { x: 1875, y: 1722 };
export const WELL: Vec = { x: 1600, y: 1900 };
export const STALL: RectOb = { kind: "rect", x: 1830, y: 1650, w: 90, h: 44 };
export const CAVE_ROCK: RectOb = { kind: "rect", x: 270, y: 150, w: 300, h: 130 };
export const SHRINES: readonly Vec[] = [
  { x: 300, y: 1400 },
  { x: 420, y: 345 },
  { x: 2950, y: 1290 },
];
export const HERBS: readonly Vec[] = [
  { x: 520, y: 1180 },
  { x: 850, y: 1350 },
  { x: 220, y: 1800 },
  { x: 640, y: 2050 },
  { x: 930, y: 2200 },
];
export const ARENA = { x: 2250, y: 150, w: 800, h: 700 };
export const BOSS_HOME: Vec = { x: 2650, y: 420 };
export const GATE: RectOb = { kind: "rect", x: 2590, y: 850, w: 120, h: 50 };
export const GATE_POINT: Vec = { x: 2650, y: 940 };
export const TORCHES: readonly Vec[] = [
  { x: 2330, y: 230 },
  { x: 2970, y: 230 },
  { x: 2330, y: 780 },
  { x: 2970, y: 780 },
  { x: 2560, y: 930 },
  { x: 2740, y: 930 },
];

export const HOUSES: readonly House[] = [
  { x: 1500, y: 1380, w: 200, h: 130, roof: "#b5483a" },
  { x: 1250, y: 1500, w: 160, h: 120, roof: "#3f7cb0" },
  { x: 1830, y: 1470, w: 170, h: 120, roof: "#c98a2b" },
  { x: 1270, y: 1860, w: 160, h: 120, roof: "#8a5bb0" },
  { x: 1800, y: 1900, w: 180, h: 120, roof: "#3f9a78" },
];

export const WALLS: readonly RectOb[] = [
  { kind: "rect", x: 2200, y: 100, w: 900, h: 50 },
  { kind: "rect", x: 2200, y: 100, w: 50, h: 800 },
  { kind: "rect", x: 3050, y: 100, w: 50, h: 800 },
  { kind: "rect", x: 2200, y: 850, w: 390, h: 50 },
  { kind: "rect", x: 2710, y: 850, w: 390, h: 50 },
];

export const LAKE: readonly CircleOb[] = [
  { kind: "circle", x: 2700, y: 1900, r: 330 },
  { kind: "circle", x: 2500, y: 2050, r: 240 },
  { kind: "circle", x: 2900, y: 1750, r: 220 },
  { kind: "circle", x: 2850, y: 2100, r: 230 },
];

export const PATHS: readonly (readonly Vec[])[] = [
  [
    { x: 1600, y: 1750 },
    { x: 1100, y: 1750 },
    { x: 700, y: 1700 },
    { x: 420, y: 1520 },
    { x: 300, y: 1455 },
  ],
  [
    { x: 1600, y: 1750 },
    { x: 1600, y: 1610 },
  ],
  [
    { x: 1450, y: 1750 },
    { x: 1450, y: 1000 },
    { x: 1100, y: 700 },
    { x: 600, y: 450 },
    { x: 420, y: 400 },
  ],
  [
    { x: 1600, y: 1750 },
    { x: 2100, y: 1750 },
    { x: 2350, y: 1500 },
    { x: 2500, y: 1250 },
    { x: 2650, y: 1050 },
    { x: 2650, y: 700 },
  ],
  [
    { x: 2500, y: 1250 },
    { x: 2950, y: 1345 },
  ],
];

export const SPAWNS: readonly { kind: EnemyKind; x: number; y: number }[] = [
  { kind: "slime", x: 700, y: 1500 },
  { kind: "slime", x: 450, y: 1650 },
  { kind: "slime", x: 850, y: 1850 },
  { kind: "slime", x: 350, y: 2100 },
  { kind: "slime", x: 620, y: 1300 },
  { kind: "slime", x: 900, y: 1600 },
  { kind: "skeleton", x: 700, y: 500 },
  { kind: "skeleton", x: 500, y: 650 },
  { kind: "skeleton", x: 900, y: 350 },
  { kind: "skeleton", x: 300, y: 600 },
  { kind: "skeleton", x: 1050, y: 650 },
  { kind: "spirit", x: 2350, y: 1320 },
  { kind: "spirit", x: 2620, y: 1380 },
  { kind: "spirit", x: 2820, y: 1180 },
  { kind: "spirit", x: 3040, y: 1440 },
  { kind: "spirit", x: 2430, y: 1080 },
  { kind: "boss", x: BOSS_HOME.x, y: BOSS_HOME.y },
];

export interface World {
  trees: Tree[];
  rocks: Rock[];
  tufts: { x: number; y: number; dark: boolean }[];
  flowers: { x: number; y: number; color: string }[];
  ripples: { x: number; y: number; p: number }[];
  /** All solid things, with and without the Shadow Peak gate. */
  solidsClosed: Obstacle[];
  solidsOpen: Obstacle[];
  /** Rect-only solids (walls, houses) for things that float over trees and rocks. */
  rectsClosed: Obstacle[];
  rectsOpen: Obstacle[];
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSeg(px: number, py: number, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len));
  return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
}

function inRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }, pad: number) {
  return x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;
}

const POINTS: Vec[] = [
  ...SHRINES,
  ...HERBS,
  ...SPAWNS,
  ...TORCHES,
  ELDER,
  MERCHANT,
  WELL,
  PLAYER_START,
  GATE_POINT,
];

/** True when scenery must not be placed here (paths, landmarks, buildings, water, arena). */
function blocked(x: number, y: number, pad: number): boolean {
  if (x < 40 || y < 40 || x > WORLD_W - 40 || y > WORLD_H - 40) return true;
  for (const path of PATHS) {
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i];
      const b = path[i + 1];
      if (a && b && distToSeg(x, y, a, b) < 50 + pad) return true;
    }
  }
  for (const p of POINTS) if (Math.hypot(x - p.x, y - p.y) < 75 + pad) return true;
  for (const h of HOUSES) if (inRect(x, y, h, 45 + pad)) return true;
  for (const c of LAKE) if (Math.hypot(x - c.x, y - c.y) < c.r + 45 + pad) return true;
  if (inRect(x, y, { x: 2200, y: 100, w: 900, h: 800 }, 45 + pad)) return true;
  if (inRect(x, y, CAVE_ROCK, 50 + pad)) return true;
  if (inRect(x, y, STALL, 40 + pad)) return true;
  return false;
}

function buildWorld(): World {
  const rng = mulberry32(20261216);
  const trees: Tree[] = [];
  const rocks: Rock[] = [];
  const placed: Vec[] = [];

  const scatter = (
    zone: { x: number; y: number; w: number; h: number },
    attempts: number,
    minDist: number,
    add: (x: number, y: number) => void,
  ) => {
    for (let i = 0; i < attempts; i++) {
      const x = zone.x + rng() * zone.w;
      const y = zone.y + rng() * zone.h;
      if (blocked(x, y, 0)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < minDist)) continue;
      placed.push({ x, y });
      add(x, y);
    }
  };

  const forest = { x: 0, y: 1000, w: 1100, h: 1400 };
  const village = { x: 1100, y: 1000, w: 1000, h: 1400 };
  const lake = { x: 2100, y: 1000, w: 1100, h: 1400 };
  const cave = { x: 0, y: 0, w: 1400, h: 1000 };
  const hills = { x: 1400, y: 0, w: 600, h: 1000 };
  const peak = { x: 2000, y: 0, w: 1200, h: 1000 };

  scatter(forest, 520, 80, (x, y) =>
    trees.push({ x, y, s: 0.9 + rng() * 0.4, variant: rng() < 0.3 ? "pine" : "oak" }),
  );
  scatter(village, 60, 170, (x, y) => {
    if (Math.hypot(x - 1600, y - 1750) > 260) trees.push({ x, y, s: 0.9 + rng() * 0.3, variant: "oak" });
  });
  scatter(lake, 70, 150, (x, y) =>
    trees.push({ x, y, s: 0.85 + rng() * 0.3, variant: rng() < 0.5 ? "pine" : "oak" }),
  );
  scatter(cave, 150, 95, (x, y) => rocks.push({ x, y, r: 16 + rng() * 18, dark: false }));
  scatter(hills, 60, 110, (x, y) => {
    if (rng() < 0.55) rocks.push({ x, y, r: 14 + rng() * 14, dark: false });
    else trees.push({ x, y, s: 0.9 + rng() * 0.3, variant: rng() < 0.5 ? "pine" : "dead" });
  });
  scatter(peak, 110, 105, (x, y) => {
    if (rng() < 0.5) rocks.push({ x, y, r: 14 + rng() * 16, dark: true });
    else trees.push({ x, y, s: 0.9 + rng() * 0.4, variant: "dead" });
  });

  const tufts: World["tufts"] = [];
  const flowers: World["flowers"] = [];
  const flowerColors = ["#ffe08a", "#ff9ec4", "#ffffff", "#b6a4ff"];
  for (let i = 0; i < 1500; i++) {
    const x = rng() * WORLD_W;
    const y = 1000 + rng() * 1400;
    if (blocked(x, y, -30)) continue;
    if (rng() < 0.22 && x > 1100) {
      flowers.push({ x, y, color: flowerColors[Math.floor(rng() * flowerColors.length)] ?? "#fff" });
    } else {
      tufts.push({ x, y, dark: x < 1100 });
    }
  }

  const ripples: World["ripples"] = [];
  for (let i = 0; i < 260 && ripples.length < 90; i++) {
    const c = LAKE[Math.floor(rng() * LAKE.length)];
    if (!c) continue;
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * (c.r - 40);
    ripples.push({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, p: rng() * 6.28 });
  }

  const solidsOpen: Obstacle[] = [
    ...HOUSES.map((h): Obstacle => ({ kind: "rect", x: h.x, y: h.y, w: h.w, h: h.h })),
    ...WALLS,
    STALL,
    CAVE_ROCK,
    ...LAKE.map((c): Obstacle => ({ kind: "circle", x: c.x, y: c.y, r: c.r - 8 })),
    ...trees.map((t): Obstacle => ({ kind: "circle", x: t.x, y: t.y, r: 13 * t.s })),
    ...rocks.map((r): Obstacle => ({ kind: "circle", x: r.x, y: r.y - r.r * 0.2, r: r.r * 0.85 })),
    ...SHRINES.map((s): Obstacle => ({ kind: "circle", x: s.x, y: s.y, r: 18 })),
    { kind: "circle", x: WELL.x, y: WELL.y, r: 26 },
    { kind: "circle", x: ELDER.x, y: ELDER.y, r: 12 },
    { kind: "circle", x: MERCHANT.x, y: MERCHANT.y, r: 12 },
  ];
  const rectsOpen = solidsOpen.filter((o) => o.kind === "rect");

  return {
    trees,
    rocks,
    tufts,
    flowers,
    ripples,
    solidsOpen,
    solidsClosed: [...solidsOpen, GATE],
    rectsOpen,
    rectsClosed: [...rectsOpen, GATE],
  };
}

let cached: World | null = null;
export function getWorld(): World {
  cached ??= buildWorld();
  return cached;
}

/** Pushes a circle out of every solid it overlaps and keeps it inside the world. */
export function resolve(x: number, y: number, r: number, solids: readonly Obstacle[]): Vec {
  for (let pass = 0; pass < 2; pass++) {
    for (const o of solids) {
      if (o.kind === "circle") {
        const min = r + o.r;
        const dx = x - o.x;
        const dy = y - o.y;
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        const d = Math.hypot(dx, dy);
        if (d >= min) continue;
        if (d < 0.001) {
          y = o.y + min;
        } else {
          x = o.x + (dx / d) * min;
          y = o.y + (dy / d) * min;
        }
      } else {
        if (x < o.x - r || x > o.x + o.w + r || y < o.y - r || y > o.y + o.h + r) continue;
        const cx = Math.max(o.x, Math.min(x, o.x + o.w));
        const cy = Math.max(o.y, Math.min(y, o.y + o.h));
        const dx = x - cx;
        const dy = y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          x = cx + (dx / d) * r;
          y = cy + (dy / d) * r;
        } else {
          const left = x - o.x;
          const right = o.x + o.w - x;
          const top = y - o.y;
          const bottom = o.y + o.h - y;
          const m = Math.min(left, right, top, bottom);
          if (m === left) x = o.x - r;
          else if (m === right) x = o.x + o.w + r;
          else if (m === top) y = o.y - r;
          else y = o.y + o.h + r;
        }
      }
    }
  }
  return {
    x: Math.max(r + 6, Math.min(WORLD_W - r - 6, x)),
    y: Math.max(r + 6, Math.min(WORLD_H - r - 6, y)),
  };
}
