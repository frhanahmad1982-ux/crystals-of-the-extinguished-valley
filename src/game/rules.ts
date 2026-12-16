// Pure game rules: the quest chain, kill goals and levelling. No browser APIs here so it stays testable.
import type { EnemyKind, Stage } from "./types";

export const STAGES: readonly Stage[] = [
  "talk",
  "herbs",
  "slimes",
  "crystal1",
  "skeletons",
  "crystal2",
  "spirits",
  "crystal3",
  "boss",
  "won",
];

export const HERB_GOAL = 5;
export const POTION_HEAL = 50;
export const POTION_PRICE = 15;

const KILL_GOALS: Partial<Record<Stage, { kind: EnemyKind; count: number }>> = {
  slimes: { kind: "slime", count: 4 },
  skeletons: { kind: "skeleton", count: 3 },
  spirits: { kind: "spirit", count: 3 },
  boss: { kind: "boss", count: 1 },
};

const CRYSTAL_STAGES: readonly Stage[] = ["crystal1", "crystal2", "crystal3"];

export interface Quest {
  stage: Stage;
  herbs: number[];
  kills: number;
}

export function newQuest(): Quest {
  return { stage: "talk", herbs: [], kills: 0 };
}

export function isStage(v: unknown): v is Stage {
  return typeof v === "string" && (STAGES as readonly string[]).includes(v);
}

function advance(q: Quest): void {
  const next = STAGES[STAGES.indexOf(q.stage) + 1];
  if (next) q.stage = next;
  q.kills = 0;
}

export function killGoal(stage: Stage): { kind: EnemyKind; count: number } | null {
  return KILL_GOALS[stage] ?? null;
}

export function crystalsCollected(stage: Stage): number {
  const i = STAGES.indexOf(stage);
  return i > 7 ? 3 : i > 5 ? 2 : i > 3 ? 1 : 0;
}

/** Finishes the opening conversation. Returns true only the first time. */
export function talkToElder(q: Quest): boolean {
  if (q.stage !== "talk") return false;
  advance(q);
  return true;
}

export function collectHerb(q: Quest, id: number): "ignored" | "collected" | "completed" {
  if (q.stage !== "herbs" || q.herbs.includes(id)) return "ignored";
  q.herbs.push(id);
  if (q.herbs.length >= HERB_GOAL) {
    advance(q);
    return "completed";
  }
  return "collected";
}

/** Counts a defeated enemy toward the active quest only. Returns true when the stage is completed. */
export function recordKill(q: Quest, kind: EnemyKind): boolean {
  const goal = killGoal(q.stage);
  if (!goal || goal.kind !== kind) return false;
  q.kills += 1;
  if (q.kills >= goal.count) {
    advance(q);
    return true;
  }
  return false;
}

export function shrineStatus(q: Quest, index: number): "locked" | "ready" | "taken" {
  if (crystalsCollected(q.stage) > index) return "taken";
  return q.stage === CRYSTAL_STAGES[index] ? "ready" : "locked";
}

export function collectCrystal(q: Quest, index: number): boolean {
  if (shrineStatus(q, index) !== "ready") return false;
  advance(q);
  return true;
}

export function objective(q: Quest): { text: string; progress: string | null } {
  const goal = killGoal(q.stage);
  const count = goal ? `${q.kills}/${goal.count}` : null;
  switch (q.stage) {
    case "talk":
      return { text: "تحدّث إلى الحكيم سامي في قرية نورا", progress: null };
    case "herbs":
      return { text: "اجمع أعشاب القمر من الغابة", progress: `${q.herbs.length}/${HERB_GOAL}` };
    case "slimes":
      return { text: "اهزم وحوش الهلام في الغابة", progress: count };
    case "crystal1":
      return { text: "خذ البلّورة الأولى من ضريح الغابة", progress: null };
    case "skeletons":
      return { text: "اهزم الهياكل العظمية قرب الكهف", progress: count };
    case "crystal2":
      return { text: "خذ البلّورة الثانية من ضريح الكهف", progress: null };
    case "spirits":
      return { text: "اهزم أرواح الظل على درب البحيرة", progress: count };
    case "crystal3":
      return { text: "خذ البلّورة الثالثة من ضريح البحيرة", progress: null };
    case "boss":
      return { text: "ادخل قمة الظلال واهزم ملك الظلال", progress: null };
    case "won":
      return { text: "عاد النور إلى الوادي", progress: null };
  }
}

// ---- Levelling ----
export const MAX_LEVEL = 20;

export function xpForLevel(level: number): number {
  return 40 + (level - 1) * 35;
}
export function maxHpForLevel(level: number): number {
  return 100 + (level - 1) * 20;
}
export function attackForLevel(level: number): number {
  return 12 + (level - 1) * 4;
}

/** Adds XP in place and returns how many levels were gained. */
export function gainXp(p: { level: number; xp: number }, amount: number): number {
  let gained = 0;
  p.xp += amount;
  while (p.level < MAX_LEVEL && p.xp >= xpForLevel(p.level)) {
    p.xp -= xpForLevel(p.level);
    p.level += 1;
    gained += 1;
  }
  return gained;
}
