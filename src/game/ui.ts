// The small, serialisable view of the game state that the React HUD renders.
import { attackForLevel, crystalsCollected, maxHpForLevel, objective, xpForLevel } from "./rules";
import type { GameState } from "./state";
import type { Mode, Toast } from "./types";
import { zoneAt } from "./world";

export interface Ui {
  mode: Mode;
  hp: number;
  maxHp: number;
  xp: number;
  xpNeed: number;
  level: number;
  attack: number;
  coins: number;
  potions: number;
  crystals: number;
  objective: string;
  progress: string | null;
  zone: string;
  boss: { hp: number; max: number } | null;
  toasts: { id: number; text: string; kind: Toast["kind"] }[];
  banner: string | null;
  dialogue: { speaker: string; line: string; index: number; total: number } | null;
  kills: number;
  played: number;
}

export function snapshot(s: GameState): Ui {
  const p = s.player;
  const obj = objective(s.quest);
  const boss = s.bossActive ? s.enemies.find((e) => e.kind === "boss" && e.alive) : undefined;
  const d = s.dialogue;
  return {
    mode: s.mode,
    hp: Math.ceil(p.hp),
    maxHp: maxHpForLevel(p.level),
    xp: p.xp,
    xpNeed: xpForLevel(p.level),
    level: p.level,
    attack: attackForLevel(p.level),
    coins: p.coins,
    potions: p.potions,
    crystals: crystalsCollected(s.quest.stage),
    objective: obj.text,
    progress: obj.progress,
    zone: zoneAt(p.x, p.y).name,
    boss: boss ? { hp: Math.max(0, Math.ceil(boss.hp)), max: boss.maxHp } : null,
    toasts: s.toasts.map((t) => ({ id: t.id, text: t.text, kind: t.kind })),
    banner: s.banner?.text ?? null,
    dialogue: d
      ? { speaker: d.speaker, line: d.lines[d.index] ?? "", index: d.index + 1, total: d.lines.length }
      : null,
    kills: s.totalKills,
    played: Math.floor(s.played),
  };
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}
