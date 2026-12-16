// Canvas rendering: pre-rendered ground, y-sorted scenery and characters, lighting, guide arrow, minimap.
import { crystalsCollected, shrineStatus } from "./rules";
import type { GameState } from "./state";
import type { Enemy, Player, Vec } from "./types";
import { ATTACK_TIME, nearestInteractable, objectiveTarget } from "./update";
import {
  ARENA,
  BOSS_HOME,
  CAVE_ROCK,
  ELDER,
  GATE,
  HERBS,
  HOUSES,
  LAKE,
  MERCHANT,
  PATHS,
  SHRINES,
  STALL,
  TORCHES,
  WALLS,
  WELL,
  WORLD_H,
  WORLD_W,
  ZONES,
  mulberry32,
  zoneAt,
  type House,
  type RectOb,
  type Rock,
  type Tree,
  type World,
} from "./world";

type Ctx = CanvasRenderingContext2D;
export interface View {
  w: number;
  h: number;
  zoom: number;
  dpr: number;
}

const GROUND_SCALE = 0.5;
const CRYSTAL_COLORS = ["#ffd34d", "#5ee6ff", "#ff8ad4"] as const;
const FONT = "Tajawal, system-ui, sans-serif";

function circle(c: Ctx, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  c.fill();
}
function oval(c: Ctx, x: number, y: number, rx: number, ry: number): void {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
  c.fill();
}
function shadow(c: Ctx, x: number, y: number, rx: number, ry: number): void {
  c.fillStyle = "rgba(10,10,30,0.28)";
  oval(c, x, y, rx, ry);
}
function rrect(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

/** Paints the whole static ground once at half resolution. */
export function buildGround(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = WORLD_W * GROUND_SCALE;
  cv.height = WORLD_H * GROUND_SCALE;
  const g = cv.getContext("2d");
  if (!g) return cv;
  g.scale(GROUND_SCALE, GROUND_SCALE);
  const rng = mulberry32(7);

  for (const z of ZONES) {
    g.fillStyle = z.base;
    g.fillRect(z.x, z.y, z.w, z.h);
  }
  // Dithered speckles also blend the borders between zones.
  for (let i = 0; i < 42000; i++) {
    const x = Math.floor((rng() * WORLD_W) / 8) * 8;
    const y = Math.floor((rng() * WORLD_H) / 8) * 8;
    const z = zoneAt(x + (rng() - 0.5) * 150, y + (rng() - 0.5) * 150);
    g.fillStyle = z.specks[Math.floor(rng() * z.specks.length)] ?? z.base;
    const size = rng() < 0.3 ? 16 : 8;
    g.fillRect(x, y, size, size);
  }

  // Lake shore sand
  g.fillStyle = "#e6d39c";
  for (const c of LAKE) circle(g, c.x, c.y, c.r + 34);
  g.fillStyle = "#d9c387";
  for (let i = 0; i < 900; i++) {
    const c = LAKE[Math.floor(rng() * LAKE.length)];
    if (!c) continue;
    const a = rng() * Math.PI * 2;
    const d = c.r + rng() * 30;
    g.fillRect(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 6, 6);
  }

  // Arena floor
  g.fillStyle = "#2a2140";
  g.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  g.strokeStyle = "rgba(160,110,255,0.35)";
  g.lineWidth = 6;
  for (const r of [120, 220, 300]) {
    g.beginPath();
    g.arc(BOSS_HOME.x, ARENA.y + ARENA.h / 2, r, 0, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(BOSS_HOME.x + Math.cos(a) * 120, ARENA.y + ARENA.h / 2 + Math.sin(a) * 120);
    g.lineTo(BOSS_HOME.x + Math.cos(a) * 300, ARENA.y + ARENA.h / 2 + Math.sin(a) * 300);
    g.stroke();
  }

  // Paths
  g.lineJoin = "round";
  g.lineCap = "round";
  const strokePaths = (color: string, width: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    for (const path of PATHS) {
      g.beginPath();
      path.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
      g.stroke();
    }
  };
  strokePaths("rgba(90,70,40,0.55)", 58);
  strokePaths("#d2b481", 48);
  g.fillStyle = "#d2b481";
  circle(g, 1600, 1750, 110);
  g.fillStyle = "#c2a26f";
  for (let i = 0; i < 2600; i++) {
    const path = PATHS[Math.floor(rng() * PATHS.length)];
    const k = path ? Math.floor(rng() * (path.length - 1)) : 0;
    const a = path?.[k];
    const b = path?.[k + 1];
    if (!a || !b) continue;
    const t = rng();
    g.fillRect(a.x + (b.x - a.x) * t + (rng() - 0.5) * 40, a.y + (b.y - a.y) * t + (rng() - 0.5) * 40, 6, 4);
  }

  // Water
  g.fillStyle = "#2f7fb8";
  for (const c of LAKE) circle(g, c.x, c.y, c.r);
  g.fillStyle = "#3d97cf";
  for (const c of LAKE) circle(g, c.x, c.y, c.r - 22);
  g.fillStyle = "#4eaedd";
  for (const c of LAKE) circle(g, c.x, c.y, c.r - 70);
  return cv;
}

function drawTree(c: Ctx, tr: Tree, t: number): void {
  const s = tr.s;
  const sway = Math.sin(t * 1.3 + tr.x * 0.05) * 1.6;
  shadow(c, tr.x, tr.y + 3, 22 * s, 8 * s);
  c.fillStyle = tr.variant === "dead" ? "#4a3d4d" : "#6b4a2b";
  c.fillRect(tr.x - 5 * s, tr.y - 24 * s, 10 * s, 28 * s);
  if (tr.variant === "oak") {
    c.fillStyle = "#2c6a32";
    circle(c, tr.x + sway * 0.5, tr.y - 40 * s, 27 * s);
    c.fillStyle = "#3b8a40";
    circle(c, tr.x - 10 * s + sway, tr.y - 48 * s, 19 * s);
    circle(c, tr.x + 12 * s + sway, tr.y - 44 * s, 17 * s);
    c.fillStyle = "#58ab52";
    circle(c, tr.x - 6 * s + sway, tr.y - 56 * s, 11 * s);
    circle(c, tr.x + 10 * s + sway, tr.y - 52 * s, 8 * s);
  } else if (tr.variant === "pine") {
    const cols = ["#1f5a3a", "#2a7048", "#3a8a58"];
    for (let i = 0; i < 3; i++) {
      const by = tr.y - 16 * s - i * 18 * s;
      const hw = (24 - i * 5) * s;
      c.fillStyle = cols[i] ?? "#2a7048";
      c.beginPath();
      c.moveTo(tr.x - hw, by);
      c.lineTo(tr.x + hw, by);
      c.lineTo(tr.x + sway * (i + 1) * 0.5, by - 30 * s);
      c.closePath();
      c.fill();
    }
  } else {
    c.strokeStyle = "#4a3d4d";
    c.lineWidth = 4 * s;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(tr.x, tr.y - 22 * s);
    c.lineTo(tr.x - 16 * s, tr.y - 46 * s);
    c.moveTo(tr.x, tr.y - 22 * s);
    c.lineTo(tr.x + 14 * s, tr.y - 50 * s);
    c.moveTo(tr.x + 7 * s, tr.y - 36 * s);
    c.lineTo(tr.x + 22 * s, tr.y - 38 * s);
    c.moveTo(tr.x - 8 * s, tr.y - 34 * s);
    c.lineTo(tr.x - 20 * s, tr.y - 30 * s);
    c.stroke();
  }
}

function drawRock(c: Ctx, r: Rock): void {
  shadow(c, r.x, r.y + r.r * 0.35, r.r * 1.05, r.r * 0.4);
  c.fillStyle = r.dark ? "#2b2540" : "#6d675c";
  oval(c, r.x, r.y - r.r * 0.25, r.r, r.r * 0.8);
  c.fillStyle = r.dark ? "#463c66" : "#9a9487";
  oval(c, r.x - r.r * 0.15, r.y - r.r * 0.45, r.r * 0.7, r.r * 0.5);
  c.fillStyle = r.dark ? "#5b4f82" : "#b8b2a4";
  oval(c, r.x - r.r * 0.3, r.y - r.r * 0.6, r.r * 0.3, r.r * 0.18);
}

function drawHouse(c: Ctx, h: House, t: number): void {
  const wallY = h.y + h.h * 0.38;
  c.fillStyle = "rgba(10,10,30,0.25)";
  c.fillRect(h.x - 4, h.y + h.h - 6, h.w + 8, 12);
  c.fillStyle = "#efe2c4";
  c.fillRect(h.x, wallY, h.w, h.h - h.h * 0.38);
  c.fillStyle = "#d9c9a3";
  c.fillRect(h.x, h.y + h.h - 10, h.w, 10);
  c.fillStyle = "#7a5632";
  c.fillRect(h.x, wallY, 5, h.h * 0.62);
  c.fillRect(h.x + h.w - 5, wallY, 5, h.h * 0.62);
  // door and windows
  c.fillStyle = "#6b4526";
  rrect(c, h.x + h.w / 2 - 13, h.y + h.h - 40, 26, 40, 6);
  c.fillStyle = "#f5c95a";
  circle(c, h.x + h.w / 2 + 7, h.y + h.h - 20, 2);
  const glow = 0.75 + Math.sin(t * 2 + h.x) * 0.1;
  for (const wx of [h.x + 22, h.x + h.w - 46]) {
    c.fillStyle = "#5a3d22";
    c.fillRect(wx - 2, h.y + h.h - 44, 28, 24);
    c.fillStyle = `rgba(255,228,140,${glow})`;
    c.fillRect(wx, h.y + h.h - 42, 24, 20);
    c.fillStyle = "#5a3d22";
    c.fillRect(wx + 11, h.y + h.h - 42, 2, 20);
  }
  // roof
  c.fillStyle = h.roof;
  c.beginPath();
  c.moveTo(h.x - 12, wallY + 6);
  c.lineTo(h.x + h.w + 12, wallY + 6);
  c.lineTo(h.x + h.w - 18, h.y - 34);
  c.lineTo(h.x + 18, h.y - 34);
  c.closePath();
  c.fill();
  c.fillStyle = "rgba(0,0,0,0.14)";
  for (let i = 1; i < 4; i++) c.fillRect(h.x - 6, h.y - 34 + i * 22, h.w + 12, 4);
  c.fillStyle = "rgba(255,255,255,0.18)";
  c.fillRect(h.x + 18, h.y - 34, h.w - 36, 5);
  c.fillStyle = "#8a7460";
  c.fillRect(h.x + h.w - 52, h.y - 50, 16, 26);
}

function drawWall(c: Ctx, w: RectOb): void {
  c.fillStyle = "#17122a";
  c.fillRect(w.x, w.y - 26, w.w, w.h + 26);
  c.fillStyle = "#2c2447";
  c.fillRect(w.x, w.y - 26, w.w, 14);
  c.fillStyle = "#3c3160";
  const horizontal = w.w > w.h;
  const n = Math.floor((horizontal ? w.w : w.h) / 25);
  for (let i = 0; i < n; i++) {
    const bx = horizontal ? w.x + i * 25 : w.x + (i % 2) * 25;
    const by = horizontal ? w.y - 26 : w.y - 26 + i * 25;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx + 12.5, by - 16 - ((i * 7) % 9));
    c.lineTo(bx + 25, by);
    c.closePath();
    c.fill();
  }
}

function drawGate(c: Ctx, t: number): void {
  const g = GATE;
  const pulse = 0.5 + Math.sin(t * 3) * 0.2;
  c.fillStyle = `rgba(150,80,255,${0.25 + pulse * 0.2})`;
  c.fillRect(g.x, g.y - 46, g.w, g.h + 46);
  c.strokeStyle = `rgba(210,170,255,${0.6 + pulse * 0.3})`;
  c.lineWidth = 4;
  for (let i = 0; i <= 6; i++) {
    const x = g.x + (i / 6) * g.w;
    c.beginPath();
    c.moveTo(x, g.y - 46);
    c.lineTo(x + Math.sin(t * 4 + i) * 3, g.y + g.h);
    c.stroke();
  }
}

function drawShrine(c: Ctx, s: GameState, i: number, t: number): void {
  const p = SHRINES[i];
  if (!p) return;
  const st = shrineStatus(s.quest, i);
  const col = CRYSTAL_COLORS[i] ?? "#fff";
  shadow(c, p.x, p.y + 8, 28, 10);
  c.fillStyle = "#8b8798";
  oval(c, p.x, p.y + 6, 26, 10);
  c.fillStyle = "#a9a5b8";
  c.fillRect(p.x - 14, p.y - 16, 28, 22);
  c.fillStyle = "#c9c5d8";
  oval(c, p.x, p.y - 16, 17, 6);
  c.fillStyle = "#77738a";
  c.fillRect(p.x - 14, p.y - 4, 28, 3);
  if (st === "taken") return;
  const by = p.y - 40 + Math.sin(t * 2 + i) * 3;
  c.save();
  c.globalAlpha = st === "locked" ? 0.45 : 1;
  c.fillStyle = st === "locked" ? "#8b86a8" : col;
  c.beginPath();
  c.moveTo(p.x, by - 16);
  c.lineTo(p.x + 10, by);
  c.lineTo(p.x, by + 16);
  c.lineTo(p.x - 10, by);
  c.closePath();
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.65)";
  c.beginPath();
  c.moveTo(p.x, by - 16);
  c.lineTo(p.x + 4, by);
  c.lineTo(p.x, by + 4);
  c.lineTo(p.x - 10, by);
  c.closePath();
  c.fill();
  c.restore();
  if (st === "locked") {
    c.strokeStyle = "rgba(170,110,255,0.8)";
    c.lineWidth = 2.5;
    c.setLineDash([7, 6]);
    c.lineDashOffset = -t * 14;
    c.beginPath();
    c.arc(p.x, by, 22, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
  }
}

function drawHerb(c: Ctx, p: Vec, t: number): void {
  const pulse = 0.6 + Math.sin(t * 3 + p.x) * 0.25;
  c.fillStyle = `rgba(150,240,255,${0.22 * pulse})`;
  circle(c, p.x, p.y - 6, 20);
  c.strokeStyle = "#3fae7a";
  c.lineWidth = 2.5;
  c.lineCap = "round";
  for (const a of [-0.6, 0, 0.6]) {
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.quadraticCurveTo(p.x + a * 8, p.y - 8, p.x + a * 14, p.y - 14);
    c.stroke();
  }
  c.fillStyle = "#d9fbff";
  for (const a of [-0.6, 0, 0.6]) circle(c, p.x + a * 14, p.y - 15, 3.4);
  c.fillStyle = "#ffffff";
  circle(c, p.x, p.y - 15, 1.6);
}

function drawNpc(c: Ctx, p: Vec, kind: "elder" | "merchant", t: number): void {
  const bob = Math.sin(t * 2 + p.x) * 0.8;
  shadow(c, p.x, p.y + 10, 11, 4);
  c.save();
  c.translate(p.x, p.y + bob);
  if (kind === "elder") {
    c.fillStyle = "#6d4fb3";
    c.beginPath();
    c.moveTo(-10, 11);
    c.lineTo(10, 11);
    c.lineTo(7, -8);
    c.lineTo(-7, -8);
    c.closePath();
    c.fill();
    c.fillStyle = "#f2c14e";
    c.fillRect(-8, 1, 16, 2.5);
    c.fillStyle = "#e8bf99";
    circle(c, 0, -13, 7.5);
    c.fillStyle = "#f4f1ea";
    c.beginPath();
    c.moveTo(-6, -11);
    c.lineTo(6, -11);
    c.lineTo(0, 3);
    c.closePath();
    c.fill();
    c.fillStyle = "#4b3590";
    c.beginPath();
    c.arc(0, -15, 8, Math.PI, 0);
    c.fill();
    c.fillStyle = "#2a2233";
    circle(c, -3, -13, 1.1);
    circle(c, 3, -13, 1.1);
    c.strokeStyle = "#7a5632";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(13, 11);
    c.lineTo(13, -22);
    c.stroke();
    c.fillStyle = "#9ff3ff";
    circle(c, 13, -24, 3.5);
  } else {
    c.fillStyle = "#e07a3a";
    c.beginPath();
    c.moveTo(-10, 11);
    c.lineTo(10, 11);
    c.lineTo(7, -8);
    c.lineTo(-7, -8);
    c.closePath();
    c.fill();
    c.fillStyle = "#fff3d6";
    c.fillRect(-6, -2, 12, 9);
    c.fillStyle = "#e8bf99";
    circle(c, 0, -13, 7.5);
    c.fillStyle = "#f3d27a";
    c.beginPath();
    c.arc(0, -14, 8.5, Math.PI * 0.95, Math.PI * 0.05);
    c.fill();
    c.fillRect(-8.5, -14, 3, 9);
    c.fillRect(5.5, -14, 3, 9);
    c.fillStyle = "#2a2233";
    circle(c, -3, -12.5, 1.1);
    circle(c, 3, -12.5, 1.1);
  }
  c.restore();
}

function drawStall(c: Ctx): void {
  const s = STALL;
  c.fillStyle = "#8a5f38";
  c.fillRect(s.x, s.y + 14, s.w, s.h - 14);
  c.fillStyle = "#a67748";
  c.fillRect(s.x, s.y + 10, s.w, 8);
  for (let i = 0; i < 3; i++) {
    const bx = s.x + 18 + i * 27;
    c.fillStyle = ["#ff6f91", "#7fe3a2", "#7fb8ff"][i] ?? "#fff";
    rrect(c, bx - 5, s.y, 10, 11, 3);
    c.fillStyle = "#e9e2cf";
    c.fillRect(bx - 2, s.y - 4, 4, 5);
  }
  c.fillStyle = "#7a5632";
  c.fillRect(s.x, s.y - 34, 4, 50);
  c.fillRect(s.x + s.w - 4, s.y - 34, 4, 50);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 ? "#f4efe2" : "#d9534f";
    c.fillRect(s.x - 6 + i * ((s.w + 12) / 6), s.y - 44, (s.w + 12) / 6, 16);
  }
}

function drawWell(c: Ctx, t: number): void {
  const w = WELL;
  shadow(c, w.x, w.y + 12, 32, 12);
  c.fillStyle = "#8d8a94";
  oval(c, w.x, w.y, 28, 18);
  c.fillStyle = "#6d6a75";
  c.fillRect(w.x - 28, w.y, 56, 12);
  oval(c, w.x, w.y + 12, 28, 10);
  c.fillStyle = "#3d97cf";
  oval(c, w.x, w.y, 20, 11);
  c.fillStyle = `rgba(255,255,255,${0.3 + Math.sin(t * 2.5) * 0.15})`;
  oval(c, w.x - 5, w.y - 2, 7, 2.5);
  c.fillStyle = "#7a5632";
  c.fillRect(w.x - 26, w.y - 44, 4, 46);
  c.fillRect(w.x + 22, w.y - 44, 4, 46);
  c.fillStyle = "#b5483a";
  c.beginPath();
  c.moveTo(w.x - 34, w.y - 40);
  c.lineTo(w.x + 34, w.y - 40);
  c.lineTo(w.x, w.y - 62);
  c.closePath();
  c.fill();
}

function drawCave(c: Ctx): void {
  const r = CAVE_ROCK;
  c.fillStyle = "#5c574e";
  c.beginPath();
  c.moveTo(r.x - 14, r.y + r.h);
  c.lineTo(r.x + 20, r.y + 10);
  c.lineTo(r.x + 90, r.y - 46);
  c.lineTo(r.x + 170, r.y - 60);
  c.lineTo(r.x + 250, r.y - 30);
  c.lineTo(r.x + r.w + 14, r.y + r.h);
  c.closePath();
  c.fill();
  c.fillStyle = "#7a7469";
  c.beginPath();
  c.moveTo(r.x + 30, r.y + 30);
  c.lineTo(r.x + 95, r.y - 34);
  c.lineTo(r.x + 165, r.y - 48);
  c.lineTo(r.x + 130, r.y + 10);
  c.closePath();
  c.fill();
  c.fillStyle = "#15121c";
  c.beginPath();
  c.moveTo(r.x + 105, r.y + r.h);
  c.quadraticCurveTo(r.x + 150, r.y + 10, r.x + 195, r.y + r.h);
  c.closePath();
  c.fill();
}

function drawTorch(c: Ctx, p: Vec, t: number): void {
  c.fillStyle = "#3a2f4a";
  c.fillRect(p.x - 3, p.y - 26, 6, 30);
  const f = Math.sin(t * 12 + p.x) * 2;
  c.fillStyle = "#b060ff";
  oval(c, p.x, p.y - 32 + f * 0.3, 6, 9 + f);
  c.fillStyle = "#f0d0ff";
  oval(c, p.x, p.y - 30, 2.5, 4);
}

function drawPlayer(c: Ctx, p: Player, t: number): void {
  const bob = p.moving ? Math.sin(p.walk * 2) * 1.2 : Math.sin(t * 2.2) * 0.6;
  const step = p.moving ? Math.sin(p.walk) : 0;
  shadow(c, p.x, p.y + 10, 10, 4);
  c.save();
  c.translate(p.x, p.y);
  if (p.invuln > 0 && Math.floor(t * 18) % 2 === 0) c.globalAlpha = 0.4;

  const swinging = p.attackT > 0;
  const prog = 1 - p.attackT / ATTACK_TIME;
  const sword = (behind: boolean) => {
    if (swinging) {
      const up = Math.sin(p.face) < -0.3;
      if (up !== behind) return;
      const a = p.face - 1.2 + prog * 2.4;
      c.strokeStyle = "rgba(255,255,255,0.55)";
      c.lineWidth = 9;
      c.lineCap = "round";
      c.beginPath();
      c.arc(0, -3, 30, p.face - 1.2, a);
      c.stroke();
      c.strokeStyle = "rgba(160,240,255,0.35)";
      c.lineWidth = 16;
      c.beginPath();
      c.arc(0, -3, 26, Math.max(p.face - 1.2, a - 0.7), a);
      c.stroke();
      c.strokeStyle = "#e9f3ff";
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(Math.cos(a) * 9, -3 + Math.sin(a) * 9);
      c.lineTo(Math.cos(a) * 34, -3 + Math.sin(a) * 34);
      c.stroke();
      c.strokeStyle = "#f2c14e";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(Math.cos(a) * 7, -3 + Math.sin(a) * 7);
      c.lineTo(Math.cos(a) * 12, -3 + Math.sin(a) * 12);
      c.stroke();
    } else {
      if ((p.dir === "up") !== behind) return;
      const sx = p.dir === "left" ? -10 : 10;
      c.strokeStyle = "#dfe9f5";
      c.lineWidth = 3;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(sx, 4 + bob);
      c.lineTo(sx + (p.dir === "left" ? -5 : 5), -12 + bob);
      c.stroke();
      c.fillStyle = "#f2c14e";
      c.fillRect(sx - 3, 2 + bob, 6, 3);
    }
  };

  sword(true);
  c.fillStyle = "#3b2f2a";
  c.fillRect(-6, 4, 5, 7 + step * 2.5);
  c.fillRect(1, 4, 5, 7 - step * 2.5);
  if (p.dir === "up") {
    c.fillStyle = "#c0392b";
    rrect(c, -8, -7 + bob, 16, 15, 4);
  }
  c.fillStyle = "#1f9e8f";
  rrect(c, -8, -7 + bob, 16, 13, 4);
  c.fillStyle = "#2bc0ad";
  c.fillRect(-8, -7 + bob, 16, 4);
  c.fillStyle = "#f2c14e";
  c.fillRect(-8, 2 + bob, 16, 2.5);
  if (p.dir === "up") {
    c.fillStyle = "#c0392b";
    rrect(c, -7, -6 + bob, 14, 13, 3);
  }
  c.fillStyle = "#f1c9a0";
  circle(c, 0, -12 + bob, 7.5);
  c.fillStyle = "#5a3418";
  if (p.dir === "up") {
    circle(c, 0, -12.5 + bob, 7.8);
  } else {
    c.beginPath();
    c.arc(0, -13 + bob, 8, Math.PI, 0);
    c.fill();
    if (p.dir === "left") c.fillRect(1, -14 + bob, 7, 6);
    if (p.dir === "right") c.fillRect(-8, -14 + bob, 7, 6);
  }
  c.fillStyle = "#231a2e";
  if (p.dir === "down") {
    circle(c, -3, -11 + bob, 1.2);
    circle(c, 3, -11 + bob, 1.2);
  } else if (p.dir === "left") {
    circle(c, -4.5, -11 + bob, 1.2);
  } else if (p.dir === "right") {
    circle(c, 4.5, -11 + bob, 1.2);
  }
  if (p.dir !== "up") {
    c.fillStyle = "#c0392b";
    c.fillRect(-7, -6 + bob, 14, 2.5);
  }
  sword(false);
  c.restore();
}

function drawEnemy(c: Ctx, e: Enemy, t: number): void {
  c.save();
  c.translate(e.x, e.y);
  if (e.kind === "slime") {
    const hop = e.state === "chase" ? Math.max(0, Math.sin(((e.t % 0.9) / 0.5) * Math.PI)) : 0;
    const sq = 1 + Math.sin(e.t * 5) * 0.08 + hop * 0.18;
    shadow(c, 0, 6, 13, 4.5);
    c.translate(0, -hop * 8);
    c.fillStyle = "#3da455";
    oval(c, 0, -5, 14 / sq, 11 * sq);
    c.fillStyle = "#62cf74";
    oval(c, 0, -7, 12 / sq, 8.5 * sq);
    c.fillStyle = "rgba(255,255,255,0.6)";
    oval(c, -5, -11, 3.5, 2);
    c.fillStyle = "#16321d";
    circle(c, -4, -5, 1.8);
    circle(c, 4, -5, 1.8);
  } else if (e.kind === "skeleton") {
    const step = Math.sin(e.t * 9) * (e.state === "chase" ? 2.5 : 0.5);
    shadow(c, 0, 10, 10, 4);
    if (e.faceLeft) c.scale(-1, 1);
    c.fillStyle = "#d8d2c0";
    c.fillRect(-5, 3, 3.5, 8 + step);
    c.fillRect(1.5, 3, 3.5, 8 - step);
    c.fillStyle = "#ece7d8";
    rrect(c, -7, -7, 14, 12, 3);
    c.fillStyle = "#5d5868";
    for (let i = 0; i < 3; i++) c.fillRect(-5, -5 + i * 3.4, 10, 1.4);
    c.fillStyle = "#f5f1e4";
    circle(c, 0, -13, 7.5);
    c.fillRect(-4, -8, 8, 4);
    c.fillStyle = "#1b1726";
    circle(c, -3, -13, 2);
    circle(c, 3, -13, 2);
    c.fillRect(-3, -7, 1.2, 2.5);
    c.fillRect(-0.6, -7, 1.2, 2.5);
    c.fillRect(1.8, -7, 1.2, 2.5);
    c.strokeStyle = "#a9b2bd";
    c.lineWidth = 2.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(10, 3);
    c.lineTo(15, -14);
    c.stroke();
  } else if (e.kind === "spirit") {
    const fl = Math.sin(e.t * 4) * 3;
    c.translate(0, -8 + fl);
    const g = c.createRadialGradient(0, -4, 2, 0, -4, 20);
    g.addColorStop(0, "rgba(220,190,255,0.95)");
    g.addColorStop(0.6, "rgba(120,70,220,0.75)");
    g.addColorStop(1, "rgba(60,20,120,0)");
    c.fillStyle = g;
    circle(c, 0, -4, 20);
    c.fillStyle = "rgba(110,60,210,0.75)";
    c.beginPath();
    c.moveTo(-10, 0);
    c.quadraticCurveTo(-8 + Math.sin(e.t * 6) * 4, 14, Math.sin(e.t * 5) * 5, 22);
    c.quadraticCurveTo(8 + Math.sin(e.t * 6) * 4, 12, 10, 0);
    c.closePath();
    c.fill();
    c.fillStyle = "#fff";
    oval(c, -4, -5, 2.4, 3.2);
    oval(c, 4, -5, 2.4, 3.2);
  } else {
    const breathe = Math.sin(t * 2.5) * 1.5;
    shadow(c, 0, 14, 30, 10);
    const aura = c.createRadialGradient(0, -14, 6, 0, -14, 58);
    aura.addColorStop(0, "rgba(170,70,255,0.45)");
    aura.addColorStop(1, "rgba(60,0,120,0)");
    c.fillStyle = aura;
    circle(c, 0, -14, 58);
    c.fillStyle = "#1a1030";
    c.beginPath();
    c.moveTo(-28, 16);
    c.quadraticCurveTo(-34, -20, -14, -34 + breathe);
    c.lineTo(14, -34 + breathe);
    c.quadraticCurveTo(34, -20, 28, 16);
    c.closePath();
    c.fill();
    c.fillStyle = "#35215c";
    c.beginPath();
    c.moveTo(-10, 16);
    c.lineTo(0, -26 + breathe);
    c.lineTo(10, 16);
    c.closePath();
    c.fill();
    c.fillStyle = "#0e081c";
    circle(c, 0, -36 + breathe, 15);
    c.fillStyle = e.state === "windup" || e.state === "dash" ? "#ff3b3b" : "#ff9a3b";
    oval(c, -6, -37 + breathe, 3.4, 2.2);
    oval(c, 6, -37 + breathe, 3.4, 2.2);
    c.fillStyle = "#e0b93e";
    c.beginPath();
    c.moveTo(-14, -47 + breathe);
    c.lineTo(-14, -60 + breathe);
    c.lineTo(-7, -52 + breathe);
    c.lineTo(0, -64 + breathe);
    c.lineTo(7, -52 + breathe);
    c.lineTo(14, -60 + breathe);
    c.lineTo(14, -47 + breathe);
    c.closePath();
    c.fill();
    c.fillStyle = "#c44dff";
    circle(c, 0, -52 + breathe, 2.5);
    if (e.state === "cast") {
      c.strokeStyle = `rgba(200,120,255,${0.5 + Math.sin(t * 30) * 0.3})`;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, -10, 44 - e.timer * 30, 0, Math.PI * 2);
      c.stroke();
    }
  }
  if (e.flash > 0) {
    c.globalAlpha = 0.75;
    c.fillStyle = "#fff";
    oval(c, 0, e.kind === "boss" ? -14 : -6, e.r + 5, e.kind === "boss" ? e.r + 16 : e.r + 3);
  }
  c.restore();

  if (e.kind === "boss" && e.state === "windup") {
    c.strokeStyle = "rgba(255,60,60,0.55)";
    c.lineWidth = 26;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(e.x, e.y);
    c.lineTo(e.x + e.dx * 160, e.y + e.dy * 160);
    c.stroke();
  }
  if (e.kind !== "boss" && e.hp < e.maxHp) {
    const w = 26;
    c.fillStyle = "rgba(0,0,0,0.6)";
    c.fillRect(e.x - w / 2 - 1, e.y - e.r - 20, w + 2, 5);
    c.fillStyle = "#ff5a5a";
    c.fillRect(e.x - w / 2, e.y - e.r - 19, w * Math.max(0, e.hp / e.maxHp), 3);
  }
}

function glow(c: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.globalAlpha = alpha;
  c.fillStyle = g;
  circle(c, x, y, r);
  c.globalAlpha = 1;
}

/** How dark the scene is at the player's position, 0 (day) to ~0.65 (Shadow Peak). */
export function darknessAt(p: Vec): number {
  const dPeak = Math.hypot(p.x - 2650, p.y - 500);
  const dCave = Math.hypot(p.x - 450, p.y - 350);
  const peak = Math.max(0, Math.min(1, 1 - (dPeak - 600) / 900)) * 0.66;
  const cave = Math.max(0, Math.min(1, 1 - (dCave - 350) / 650)) * 0.3;
  return Math.max(peak, cave);
}

export function render(c: Ctx, s: GameState, world: World, ground: HTMLCanvasElement, v: View): void {
  const vw = v.w / v.zoom;
  const vh = v.h / v.zoom;
  let cx = s.cam.x;
  let cy = s.cam.y;
  if (s.shake > 0) {
    cx += (Math.random() - 0.5) * s.shake * 22;
    cy += (Math.random() - 0.5) * s.shake * 22;
  }
  const k = v.dpr * v.zoom;
  c.setTransform(k, 0, 0, k, -cx * k, -cy * k);
  c.fillStyle = "#141126";
  c.fillRect(cx - 20, cy - 20, vw + 40, vh + 40);

  const x0 = Math.max(0, cx);
  const y0 = Math.max(0, cy);
  const x1 = Math.min(WORLD_W, cx + vw);
  const y1 = Math.min(WORLD_H, cy + vh);
  if (x1 > x0 && y1 > y0) {
    c.drawImage(
      ground,
      x0 * GROUND_SCALE,
      y0 * GROUND_SCALE,
      (x1 - x0) * GROUND_SCALE,
      (y1 - y0) * GROUND_SCALE,
      x0,
      y0,
      x1 - x0,
      y1 - y0,
    );
  }
  const t = s.time;
  const vis = (x: number, y: number, m: number) =>
    x > cx - m && x < cx + vw + m && y > cy - m && y < cy + vh + m;

  // Animated water
  c.lineCap = "round";
  c.lineWidth = 2;
  for (const r of world.ripples) {
    if (!vis(r.x, r.y, 30)) continue;
    const a = 0.25 + Math.sin(t * 1.6 + r.p) * 0.25;
    if (a <= 0.02) continue;
    c.strokeStyle = `rgba(255,255,255,${a})`;
    const off = Math.sin(t * 0.8 + r.p) * 6;
    c.beginPath();
    c.moveTo(r.x - 9 + off, r.y);
    c.quadraticCurveTo(r.x + off, r.y - 4, r.x + 9 + off, r.y);
    c.stroke();
  }
  // Swaying grass and flowers
  c.lineWidth = 1.6;
  for (const g of world.tufts) {
    if (!vis(g.x, g.y, 12)) continue;
    const sw = Math.sin(t * 2 + g.x * 0.07 + g.y * 0.05) * 2.5;
    c.strokeStyle = g.dark ? "#2f6e30" : "#4f9440";
    c.beginPath();
    c.moveTo(g.x - 3, g.y);
    c.lineTo(g.x - 4 + sw, g.y - 7);
    c.moveTo(g.x, g.y);
    c.lineTo(g.x + sw, g.y - 9);
    c.moveTo(g.x + 3, g.y);
    c.lineTo(g.x + 4 + sw, g.y - 7);
    c.stroke();
  }
  for (const f of world.flowers) {
    if (!vis(f.x, f.y, 10)) continue;
    const sw = Math.sin(t * 2 + f.x * 0.07) * 1.2;
    c.strokeStyle = "#4f9440";
    c.beginPath();
    c.moveTo(f.x, f.y);
    c.lineTo(f.x + sw, f.y - 7);
    c.stroke();
    c.fillStyle = f.color;
    circle(c, f.x + sw, f.y - 8, 2.6);
    c.fillStyle = "#f2a53a";
    circle(c, f.x + sw, f.y - 8, 1);
  }

  for (const pk of s.pickups) {
    if (!vis(pk.x, pk.y, 20)) continue;
    const by = pk.y - 4 - Math.abs(Math.sin(pk.t * 4)) * 5;
    shadow(c, pk.x, pk.y + 4, 6, 2.5);
    if (pk.kind === "coin") {
      c.fillStyle = "#c98f1c";
      oval(c, pk.x, by, 6 * Math.abs(Math.cos(pk.t * 3)) + 1.5, 6);
      c.fillStyle = "#ffd95a";
      oval(c, pk.x, by, 4 * Math.abs(Math.cos(pk.t * 3)) + 1, 4.5);
    } else {
      c.fillStyle = "#e9e2cf";
      c.fillRect(pk.x - 2, by - 9, 4, 5);
      c.fillStyle = "#ff5f8a";
      rrect(c, pk.x - 5.5, by - 5, 11, 11, 4);
      c.fillStyle = "rgba(255,255,255,0.6)";
      circle(c, pk.x - 2, by - 1, 1.6);
    }
  }

  // Y-sorted scenery and characters
  const items: { y: number; draw: () => void }[] = [];
  for (const tr of world.trees) if (vis(tr.x, tr.y - 30, 70)) items.push({ y: tr.y, draw: () => drawTree(c, tr, t) });
  for (const r of world.rocks) if (vis(r.x, r.y, 50)) items.push({ y: r.y, draw: () => drawRock(c, r) });
  for (const h of HOUSES) {
    if (vis(h.x + h.w / 2, h.y + h.h / 2, 180)) items.push({ y: h.y + h.h, draw: () => drawHouse(c, h, t) });
  }
  for (const w of WALLS) {
    if (cx < w.x + w.w + 40 && cx + vw > w.x - 40 && cy < w.y + w.h + 40 && cy + vh > w.y - 60) {
      items.push({ y: w.y + w.h, draw: () => drawWall(c, w) });
    }
  }
  if (crystalsCollected(s.quest.stage) < 3 && vis(GATE.x + 60, GATE.y, 120)) {
    items.push({ y: GATE.y + GATE.h, draw: () => drawGate(c, t) });
  }
  SHRINES.forEach((sh, i) => {
    if (vis(sh.x, sh.y, 70)) items.push({ y: sh.y, draw: () => drawShrine(c, s, i, t) });
  });
  if (s.quest.stage === "herbs") {
    HERBS.forEach((h, i) => {
      if (!s.quest.herbs.includes(i) && vis(h.x, h.y, 30)) items.push({ y: h.y, draw: () => drawHerb(c, h, t) });
    });
  }
  for (const tc of TORCHES) if (vis(tc.x, tc.y, 40)) items.push({ y: tc.y, draw: () => drawTorch(c, tc, t) });
  if (vis(ELDER.x, ELDER.y, 40)) items.push({ y: ELDER.y, draw: () => drawNpc(c, ELDER, "elder", t) });
  if (vis(MERCHANT.x, MERCHANT.y, 40)) {
    items.push({ y: MERCHANT.y, draw: () => drawNpc(c, MERCHANT, "merchant", t) });
  }
  if (vis(STALL.x + 45, STALL.y, 90)) items.push({ y: STALL.y + STALL.h, draw: () => drawStall(c) });
  if (vis(WELL.x, WELL.y, 80)) items.push({ y: WELL.y + 8, draw: () => drawWell(c, t) });
  if (vis(CAVE_ROCK.x + 150, CAVE_ROCK.y + 60, 260)) {
    items.push({ y: CAVE_ROCK.y + CAVE_ROCK.h, draw: () => drawCave(c) });
  }
  for (const e of s.enemies) {
    if (e.alive && vis(e.x, e.y, 90)) items.push({ y: e.y + (e.kind === "spirit" ? 6 : 0), draw: () => drawEnemy(c, e, t) });
  }
  items.push({ y: s.player.y, draw: () => drawPlayer(c, s.player, t) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  for (const pr of s.projectiles) {
    c.fillStyle = "rgba(190,110,255,0.35)";
    circle(c, pr.x, pr.y, 11);
    c.fillStyle = "#c98bff";
    circle(c, pr.x, pr.y, 6);
    c.fillStyle = "#fff";
    circle(c, pr.x, pr.y, 2.5);
  }
  for (const pt of s.particles) {
    c.globalAlpha = Math.max(0, pt.ttl / pt.max);
    c.fillStyle = pt.color;
    c.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  c.globalAlpha = 1;

  // Lighting: darker toward the cave and Shadow Peak, with a soft light around the player.
  const dark = darknessAt(s.player);
  if (dark > 0.01) {
    const px = s.player.x;
    const py = s.player.y - 6;
    const g = c.createRadialGradient(px, py, 50, px, py, 330);
    g.addColorStop(0, "rgba(14,6,36,0)");
    g.addColorStop(1, `rgba(14,6,36,${dark})`);
    c.fillStyle = g;
    c.fillRect(cx - 20, cy - 20, vw + 40, vh + 40);
  }
  c.globalCompositeOperation = "lighter";
  SHRINES.forEach((sh, i) => {
    if (!vis(sh.x, sh.y, 80) || shrineStatus(s.quest, i) !== "ready") return;
    glow(c, sh.x, sh.y - 40, 60, CRYSTAL_COLORS[i] ?? "#fff", 0.45 + Math.sin(t * 3) * 0.12);
  });
  for (const tc of TORCHES) if (vis(tc.x, tc.y, 80)) glow(c, tc.x, tc.y - 30, 70, "#8a3dff", 0.4 + Math.sin(t * 9 + tc.x) * 0.08);
  for (const e of s.enemies) {
    if (e.alive && e.kind === "spirit" && vis(e.x, e.y, 60)) glow(c, e.x, e.y - 12, 36, "#8f5cff", 0.35);
  }
  if (s.quest.stage === "herbs") {
    HERBS.forEach((h, i) => {
      if (!s.quest.herbs.includes(i) && vis(h.x, h.y, 60)) glow(c, h.x, h.y - 10, 34, "#9be8ff", 0.4);
    });
  }
  c.globalCompositeOperation = "source-over";

  // World-space labels
  c.textAlign = "center";
  c.font = `800 13px ${FONT}`;
  for (const f of s.floaters) {
    c.globalAlpha = Math.min(1, f.ttl * 2.5);
    c.lineWidth = 3;
    c.strokeStyle = "rgba(20,10,40,0.85)";
    c.strokeText(f.text, f.x, f.y);
    c.fillStyle = f.color;
    c.fillText(f.text, f.x, f.y);
  }
  c.globalAlpha = 1;

  const labelAt = (text: string, x: number, y: number, color: string) => {
    c.font = `700 12px ${FONT}`;
    const w = c.measureText(text).width + 14;
    c.fillStyle = "rgba(20,14,44,0.82)";
    rrect(c, x - w / 2, y - 14, w, 19, 6);
    c.fillStyle = color;
    c.fillText(text, x, y);
  };
  if (vis(ELDER.x, ELDER.y, 60)) labelAt("الحكيم سامي", ELDER.x, ELDER.y - 36, "#f4e3a1");
  if (vis(MERCHANT.x, MERCHANT.y, 60)) labelAt("التاجرة ليلى", MERCHANT.x, MERCHANT.y - 30, "#f4e3a1");

  const target = objectiveTarget(s);
  if (s.mode === "playing" || s.mode === "dialogue") {
    const it = nearestInteractable(s);
    if (it && s.mode === "playing") {
      labelAt(`[E] ${it.label}`, it.x, it.y - (it.kind === "shrine" ? 72 : 54), "#ffffff");
    }
    if (target) drawGuide(c, s, target, cx, cy, vw, vh, t);
  }
}

function drawGuide(
  c: Ctx,
  s: GameState,
  target: Vec,
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  t: number,
): void {
  const mx = Math.min(46, vw * 0.1);
  const top = Math.min(110, vh * 0.24);
  const bottom = Math.min(90, vh * 0.2);
  const onScreen =
    target.x > cx + mx && target.x < cx + vw - mx && target.y > cy + top && target.y < cy + vh - bottom;
  const pulse = Math.sin(t * 5);
  c.fillStyle = "#ffd34d";
  c.strokeStyle = "rgba(30,18,50,0.9)";
  c.lineWidth = 2.5;
  c.lineJoin = "round";
  if (onScreen) {
    const near = Math.hypot(target.x - s.player.x, target.y - s.player.y) < 60;
    if (near) return;
    const y = target.y - 66 + pulse * 4;
    c.beginPath();
    c.moveTo(target.x - 9, y - 12);
    c.lineTo(target.x + 9, y - 12);
    c.lineTo(target.x, y);
    c.closePath();
    c.stroke();
    c.fill();
    return;
  }
  const px = cx + vw / 2;
  const py = cy + (top + vh - bottom) / 2;
  const a = Math.atan2(target.y - py, target.x - px);
  const hx = vw / 2 - mx;
  const hy = (vh - top - bottom) / 2;
  const scale = Math.min(hx / Math.abs(Math.cos(a) || 0.0001), hy / Math.abs(Math.sin(a) || 0.0001));
  const ax = px + Math.cos(a) * (scale + pulse * 3);
  const ay = py + Math.sin(a) * (scale + pulse * 3);
  c.save();
  c.translate(ax, ay);
  c.rotate(a);
  c.beginPath();
  c.moveTo(16, 0);
  c.lineTo(-10, -12);
  c.lineTo(-4, 0);
  c.lineTo(-10, 12);
  c.closePath();
  c.stroke();
  c.fill();
  c.restore();
}

export function renderMinimap(c: Ctx, s: GameState, w: number, h: number, dpr: number): void {
  const k = w / WORLD_W;
  c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
  c.clearRect(0, 0, WORLD_W, WORLD_H);
  for (const z of ZONES) {
    c.fillStyle = z.mini;
    c.fillRect(z.x, z.y, z.w, z.h);
  }
  c.strokeStyle = "#e4cfa0";
  c.lineWidth = 34;
  c.lineJoin = "round";
  for (const path of PATHS) {
    c.beginPath();
    path.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
    c.stroke();
  }
  c.fillStyle = "#3d97cf";
  for (const l of LAKE) circle(c, l.x, l.y, l.r);
  c.fillStyle = "#7a4a34";
  for (const hs of HOUSES) c.fillRect(hs.x, hs.y, hs.w, hs.h);
  c.fillStyle = "#4a4640";
  c.fillRect(CAVE_ROCK.x, CAVE_ROCK.y - 40, CAVE_ROCK.w, CAVE_ROCK.h + 40);
  // Boss arena
  c.fillStyle = "#1c1430";
  c.fillRect(ARENA.x - 50, ARENA.y - 50, ARENA.w + 100, ARENA.h + 100);
  c.fillStyle = "#3a2a5c";
  c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  const bossAlive = s.quest.stage !== "won";
  if (bossAlive) {
    c.fillStyle = "#ff4d6d";
    c.beginPath();
    c.moveTo(BOSS_HOME.x, BOSS_HOME.y - 130);
    c.lineTo(BOSS_HOME.x + 120, BOSS_HOME.y + 90);
    c.lineTo(BOSS_HOME.x - 120, BOSS_HOME.y + 90);
    c.closePath();
    c.fill();
  }
  SHRINES.forEach((sh, i) => {
    const st = shrineStatus(s.quest, i);
    c.fillStyle = st === "taken" ? "rgba(255,255,255,0.35)" : (CRYSTAL_COLORS[i] ?? "#fff");
    c.beginPath();
    c.moveTo(sh.x, sh.y - 80);
    c.lineTo(sh.x + 60, sh.y);
    c.lineTo(sh.x, sh.y + 80);
    c.lineTo(sh.x - 60, sh.y);
    c.closePath();
    c.fill();
  });
  c.fillStyle = "#b68cff";
  circle(c, ELDER.x, ELDER.y, 50);
  const target = objectiveTarget(s);
  if (target) {
    const r = 80 + (Math.sin(s.time * 5) + 1) * 45;
    c.strokeStyle = "#ffd34d";
    c.lineWidth = 30;
    c.beginPath();
    c.arc(target.x, target.y, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = "#1b1230";
  circle(c, s.player.x, s.player.y, 78);
  c.fillStyle = "#ffffff";
  circle(c, s.player.x, s.player.y, 52);
  void h;
}
