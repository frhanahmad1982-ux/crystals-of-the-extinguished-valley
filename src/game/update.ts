// One simulation step: player, combat, enemy AI, quests, pickups and camera.
import { attackDown, moveVector, type Input } from "./input";
import {
  POTION_HEAL,
  POTION_PRICE,
  attackForLevel,
  collectCrystal,
  collectHerb,
  crystalsCollected,
  gainXp,
  killGoal,
  maxHpForLevel,
  recordKill,
  shrineStatus,
  talkToElder,
} from "./rules";
import { clearSave, writeSave, type GameState } from "./state";
import type { Enemy, EnemyKind, Toast, Vec } from "./types";
import {
  ARENA,
  BOSS_HOME,
  ELDER,
  GATE_POINT,
  HERBS,
  MERCHANT,
  PLAYER_START,
  SHRINES,
  WELL,
  WORLD_H,
  WORLD_W,
  getWorld,
  resolve,
  zoneAt,
} from "./world";

export const PLAYER_R = 11;
const PLAYER_SPEED = 155;
export const ATTACK_TIME = 0.24;
const ATTACK_CD = 0.36;
const ATTACK_RANGE = 44;
const ATTACK_ARC = 1.15;
const CRYSTAL_NAMES = ["الأولى", "الثانية", "الثالثة"];
const XP: Record<EnemyKind, number> = { slime: 12, skeleton: 22, spirit: 28, boss: 200 };
const TOUCH_DAMAGE: Record<EnemyKind, number> = { slime: 8, skeleton: 12, spirit: 14, boss: 20 };

export interface Interactable {
  kind: "elder" | "merchant" | "well" | "shrine";
  index: number;
  x: number;
  y: number;
  label: string;
}

export function inArena(p: Vec): boolean {
  return p.x > ARENA.x && p.x < ARENA.x + ARENA.w && p.y > ARENA.y && p.y < ARENA.y + ARENA.h;
}

function toast(s: GameState, text: string, kind: Toast["kind"] = "info"): void {
  s.toasts.push({ id: s.nextId++, text, kind, ttl: 3.6 });
  if (s.toasts.length > 3) s.toasts.shift();
}

function burst(s: GameState, x: number, y: number, color: string, count: number, speed = 120): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const ttl = 0.3 + Math.random() * 0.4;
    s.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      ttl,
      max: ttl,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

export function nearestInteractable(s: GameState): Interactable | null {
  const p = s.player;
  const list: Interactable[] = [
    { kind: "elder", index: 0, x: ELDER.x, y: ELDER.y, label: "تحدّث" },
    { kind: "merchant", index: 0, x: MERCHANT.x, y: MERCHANT.y, label: `اشترِ جرعة (${POTION_PRICE})` },
    { kind: "well", index: 0, x: WELL.x, y: WELL.y, label: "اشرب من البئر" },
  ];
  SHRINES.forEach((sh, i) => {
    const st = shrineStatus(s.quest, i);
    if (st !== "taken") {
      list.push({
        kind: "shrine",
        index: i,
        x: sh.x,
        y: sh.y,
        label: st === "ready" ? "خذ البلّورة" : "ضريح مختوم",
      });
    }
  });
  let best: Interactable | null = null;
  let bestD = 58;
  for (const it of list) {
    const d = Math.hypot(it.x - p.x, it.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = it;
    }
  }
  return best;
}

/** Where the guide arrow should point for the current objective. */
export function objectiveTarget(s: GameState): Vec | null {
  const p = s.player;
  const nearest = (pts: readonly Vec[]): Vec | null => {
    let best: Vec | null = null;
    let bd = Infinity;
    for (const v of pts) {
      const d = Math.hypot(v.x - p.x, v.y - p.y);
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
    return best;
  };
  switch (s.quest.stage) {
    case "talk":
      return ELDER;
    case "herbs":
      return nearest(HERBS.filter((_, i) => !s.quest.herbs.includes(i)));
    case "crystal1":
      return SHRINES[0] ?? null;
    case "crystal2":
      return SHRINES[1] ?? null;
    case "crystal3":
      return SHRINES[2] ?? null;
    case "boss": {
      if (!inArena(p)) return GATE_POINT;
      return s.enemies.find((e) => e.kind === "boss" && e.alive) ?? BOSS_HOME;
    }
    case "won":
      return null;
    default: {
      const goal = killGoal(s.quest.stage);
      if (!goal) return null;
      const all = s.enemies.filter((e) => e.kind === goal.kind);
      const alive = all.filter((e) => e.alive);
      return nearest(alive) ?? nearest(all.map((e) => ({ x: e.homeX, y: e.homeY })));
    }
  }
}

function elderLines(s: GameState): string[] {
  switch (s.quest.stage) {
    case "talk":
      return [
        "أهلًا بك أيها الحارس الشاب. كنتُ في انتظارك.",
        "في ليلةٍ بلا قمر، سُرقت بلّورات النور الثلاث من قرية نورا.",
        "سرقها ملك الظلال ليُطفئ الوادي كلّه ويُغرقه في العتمة.",
        "أخفى أتباعه البلّورات في أضرحة الغابة والكهف وشاطئ البحيرة.",
        "ابدأ بجمع خمسٍ من أعشاب القمر من الغابة غربًا؛ نورها يوقظ الأضرحة.",
        "اضرب بسيفك، واشرب جرعاتك عند الحاجة… والنور يحرسك يا بُنيّ.",
      ];
    case "herbs":
      return ["أعشاب القمر تتوهّج بين أشجار الغابة غرب القرية. اجمع خمسًا منها."];
    case "slimes":
      return ["وحوش الهلام تحرس ضريح الغابة. اهزم أربعةً منها ليضعف الختم."];
    case "crystal1":
      return ["انكسر الختم! البلّورة الأولى تنتظرك في ضريح الغابة."];
    case "skeletons":
    case "crystal2":
      return ["اتبع الدرب شمالًا ثم غربًا نحو الكهف الصخري. الهياكل العظمية تحرس البلّورة الثانية."];
    case "spirits":
    case "crystal3":
      return ["أرواح الظل تحوم شرقًا على الدرب بين البحيرة والقمة. هناك تجد البلّورة الثالثة."];
    default:
      return ["البلّورات الثلاث معك! بوابة قمة الظلال فُتحت. واجه ملك الظلال وأعِد النور."];
  }
}

function advanceDialogue(s: GameState): void {
  const d = s.dialogue;
  if (!d) return;
  s.sfx.push("talk");
  if (d.index < d.lines.length - 1) {
    d.index += 1;
    return;
  }
  s.dialogue = null;
  s.mode = "playing";
  if (d.after === "elder" && talkToElder(s.quest)) {
    toast(s, "مهمة جديدة: اجمع أعشاب القمر من الغابة", "good");
    s.sfx.push("quest");
    writeSave(s);
  }
}

function giveXp(s: GameState, amount: number): void {
  const p = s.player;
  const gained = gainXp(p, amount);
  if (gained > 0) {
    p.hp = maxHpForLevel(p.level);
    s.banner = {
      text: `ارتقيت إلى المستوى ${p.level}! الصحة القصوى ${maxHpForLevel(p.level)} · الهجوم ${attackForLevel(p.level)}`,
      ttl: 3.5,
    };
    s.sfx.push("level");
    burst(s, p.x, p.y - 8, "#ffe27a", 26, 160);
  }
}

function hurtPlayer(s: GameState, dmg: number, fromX: number, fromY: number): void {
  const p = s.player;
  if (p.invuln > 0 || s.winTimer > 0) return;
  p.hp -= dmg;
  p.invuln = 0.9;
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  p.kx = Math.cos(a) * 300;
  p.ky = Math.sin(a) * 300;
  s.shake = 0.3;
  s.floaters.push({ x: p.x, y: p.y - 24, text: `-${dmg}`, color: "#ff6b6b", ttl: 0.8 });
  burst(s, p.x, p.y - 6, "#ff6b6b", 8);
  if (p.hp <= 0) {
    p.hp = 0;
    s.mode = "gameover";
    s.sfx.push("death");
  } else {
    s.sfx.push("hurt");
  }
}

function killEnemy(s: GameState, e: Enemy): void {
  e.alive = false;
  e.respawn = 22;
  s.totalKills += 1;
  const colors: Record<EnemyKind, string> = {
    slime: "#6fd67c",
    skeleton: "#e9e4d4",
    spirit: "#b48cff",
    boss: "#c44dff",
  };
  burst(s, e.x, e.y - 8, colors[e.kind], e.kind === "boss" ? 70 : 16, e.kind === "boss" ? 260 : 130);
  if (e.kind !== "boss") {
    const roll = Math.random();
    if (roll < 0.55) {
      const amount = e.kind === "slime" ? 1 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 4);
      s.pickups.push({ id: s.nextId++, kind: "coin", x: e.x, y: e.y, amount, t: 0 });
    } else if (roll < 0.7) {
      s.pickups.push({ id: s.nextId++, kind: "potion", x: e.x, y: e.y, amount: 1, t: 0 });
    }
  }
  s.floaters.push({ x: e.x, y: e.y - 30, text: `+${XP[e.kind]} خبرة`, color: "#7ee8e0", ttl: 1.1 });
  giveXp(s, XP[e.kind]);
  const done = recordKill(s.quest, e.kind);
  if (done) {
    if (s.quest.stage === "won") {
      s.winTimer = 2;
      s.projectiles.length = 0;
      s.player.coins += 50;
      toast(s, "سقط ملك الظلال! النور يعود إلى الوادي…", "good");
      s.sfx.push("victory");
      clearSave();
    } else {
      toast(s, "انكسر ختم الضريح! اذهب وخذ البلّورة", "good");
      s.sfx.push("quest");
      writeSave(s);
    }
  }
}

function damageEnemy(s: GameState, e: Enemy, dmg: number): void {
  const p = s.player;
  e.hp -= dmg;
  e.flash = 0.14;
  const a = Math.atan2(e.y - p.y, e.x - p.x);
  const kb = e.kind === "boss" ? 50 : 250;
  e.kx = Math.cos(a) * kb;
  e.ky = Math.sin(a) * kb;
  s.floaters.push({ x: e.x, y: e.y - e.r - 14, text: String(dmg), color: "#fff3b0", ttl: 0.7 });
  burst(s, e.x, e.y - 6, "#ffffff", 5, 90);
  s.sfx.push("hit");
  if (e.hp <= 0) killEnemy(s, e);
}

function interact(s: GameState): void {
  const it = nearestInteractable(s);
  const p = s.player;
  if (!it) return;
  if (it.kind === "elder") {
    s.dialogue = {
      speaker: "الحكيم سامي",
      lines: elderLines(s),
      index: 0,
      after: s.quest.stage === "talk" ? "elder" : null,
    };
    s.mode = "dialogue";
    s.sfx.push("talk");
  } else if (it.kind === "merchant") {
    if (p.coins >= POTION_PRICE) {
      p.coins -= POTION_PRICE;
      p.potions += 1;
      toast(s, `التاجرة ليلى: تفضّل جرعة شفاء! (−${POTION_PRICE} قطعة)`, "good");
      s.sfx.push("coin");
      writeSave(s);
    } else {
      toast(s, `التاجرة ليلى: الجرعة بـ${POTION_PRICE} قطعة ذهبية. عُد حين تجمعها.`, "warn");
      s.sfx.push("deny");
    }
  } else if (it.kind === "well") {
    if (p.hp < maxHpForLevel(p.level)) {
      p.hp = maxHpForLevel(p.level);
      toast(s, "شربت من ماء البئر العذب واستعدت عافيتك", "good");
      burst(s, p.x, p.y - 8, "#7fd4ff", 14);
      s.sfx.push("potion");
    } else {
      toast(s, "ماء البئر عذب… لكن صحتك كاملة");
    }
  } else if (collectCrystal(s.quest, it.index)) {
    s.banner = { text: `حصلت على البلّورة ${CRYSTAL_NAMES[it.index] ?? ""}!`, ttl: 3 };
    burst(s, it.x, it.y - 30, ["#ffd34d", "#5ee6ff", "#ff8ad4"][it.index] ?? "#fff", 40, 200);
    s.sfx.push("crystal");
    giveXp(s, 50);
    if (crystalsCollected(s.quest.stage) === 3) {
      toast(s, "فُتحت بوابة قمة الظلال في الشمال الشرقي!", "warn");
    }
    writeSave(s);
  } else {
    toast(s, "الضريح مختوم بالظلال… أكمل مهمتك الحالية أولًا", "warn");
    s.sfx.push("deny");
  }
}

function moveToward(e: Enemy, tx: number, ty: number, speed: number, dt: number): number {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d > 1) {
    e.x += (dx / d) * speed * dt;
    e.y += (dy / d) * speed * dt;
    if (Math.abs(dx) > 2) e.faceLeft = dx < 0;
  }
  return d;
}

function updateBoss(s: GameState, e: Enemy, dt: number): void {
  const p = s.player;
  if (!s.bossActive) {
    e.state = "idle";
    e.hp = e.maxHp;
    moveToward(e, e.homeX, e.homeY, 60, dt);
    return;
  }
  const enraged = e.hp < e.maxHp * 0.5;
  const d = Math.hypot(p.x - e.x, p.y - e.y);
  if (e.state === "idle") {
    e.state = "chase";
    e.cd1 = 2.5;
    e.cd2 = 4;
    s.sfx.push("boss");
  }
  if (e.state === "chase") {
    moveToward(e, p.x, p.y, enraged ? 84 : 62, dt);
    e.cd1 -= dt;
    e.cd2 -= dt;
    if (e.cd1 <= 0 && d < 380) {
      e.state = "windup";
      e.timer = 0.65;
    } else if (e.cd2 <= 0) {
      e.state = "cast";
      e.timer = 0.55;
    }
  } else if (e.state === "windup") {
    e.timer -= dt;
    e.dx = (p.x - e.x) / Math.max(1, d);
    e.dy = (p.y - e.y) / Math.max(1, d);
    if (e.timer <= 0) {
      e.state = "dash";
      e.timer = 0.42;
      s.sfx.push("boss");
    }
  } else if (e.state === "dash") {
    e.timer -= dt;
    e.x += e.dx * 400 * dt;
    e.y += e.dy * 400 * dt;
    if (e.timer <= 0) {
      e.state = "chase";
      e.cd1 = enraged ? 2.2 : 3.2;
    }
  } else {
    e.timer -= dt;
    if (e.timer <= 0) {
      const n = enraged ? 12 : 8;
      const off = Math.random() * Math.PI;
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * Math.PI * 2;
        s.projectiles.push({ x: e.x, y: e.y - 10, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, ttl: 3.2 });
      }
      s.sfx.push("boss");
      e.state = "chase";
      e.cd2 = enraged ? 3.4 : 5;
    }
  }
  e.x = Math.max(ARENA.x + e.r, Math.min(ARENA.x + ARENA.w - e.r, e.x));
  e.y = Math.max(ARENA.y + e.r, Math.min(ARENA.y + ARENA.h - e.r, e.y));
}

function updateEnemies(s: GameState, dt: number): void {
  const p = s.player;
  const world = getWorld();
  const open = crystalsCollected(s.quest.stage) === 3;
  const solids = open ? world.solidsOpen : world.solidsClosed;
  const rects = open ? world.rectsOpen : world.rectsClosed;

  for (const e of s.enemies) {
    if (!e.alive) {
      if (e.kind === "boss") continue;
      e.respawn -= dt;
      if (e.respawn <= 0 && Math.hypot(p.x - e.homeX, p.y - e.homeY) > 360) {
        e.alive = true;
        e.hp = e.maxHp;
        e.x = e.homeX;
        e.y = e.homeY;
        e.kx = 0;
        e.ky = 0;
      }
      continue;
    }
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    e.x += e.kx * dt;
    e.y += e.ky * dt;
    const decay = Math.exp(-9 * dt);
    e.kx *= decay;
    e.ky *= decay;

    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (e.kind === "boss") {
      updateBoss(s, e, dt);
    } else {
      const range = e.kind === "slime" ? 230 : e.kind === "skeleton" ? 270 : 320;
      const leashed = Math.hypot(p.x - e.homeX, p.y - e.homeY) < 520;
      const aggro = d < range && leashed && s.winTimer <= 0;
      if (aggro) {
        e.state = "chase";
        if (e.kind === "slime") {
          if (e.t % 0.9 < 0.5) moveToward(e, p.x, p.y, 105, dt);
        } else if (e.kind === "skeleton") {
          moveToward(e, p.x, p.y, 80, dt);
        } else {
          const w = Math.sin(e.t * 3) * 0.6;
          const dx = (p.x - e.x) / Math.max(1, d);
          const dy = (p.y - e.y) / Math.max(1, d);
          moveToward(e, p.x - dy * w * 60, p.y + dx * w * 60, 94, dt);
        }
      } else {
        e.state = "idle";
        e.wanderT -= dt;
        if (e.wanderT <= 0) {
          e.wanderT = 2 + Math.random() * 3;
          const a = Math.random() * Math.PI * 2;
          e.wanderX = e.homeX + Math.cos(a) * 70 * Math.random();
          e.wanderY = e.homeY + Math.sin(a) * 70 * Math.random();
        }
        const far = Math.hypot(e.x - e.homeX, e.y - e.homeY) > 120;
        if (far) moveToward(e, e.homeX, e.homeY, 70, dt);
        else if (Math.hypot(e.wanderX - e.x, e.wanderY - e.y) > 4) moveToward(e, e.wanderX, e.wanderY, 26, dt);
      }
      const pos = resolve(e.x, e.y, e.r, e.kind === "spirit" ? rects : solids);
      e.x = pos.x;
      e.y = pos.y;
    }

    if (d < e.r + PLAYER_R + 2) {
      hurtPlayer(s, e.kind === "boss" && e.state === "dash" ? 26 : TOUCH_DAMAGE[e.kind], e.x, e.y);
    }
  }

  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const pr = s.projectiles[i];
    if (!pr) continue;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.ttl -= dt;
    const out =
      pr.x < ARENA.x || pr.x > ARENA.x + ARENA.w || pr.y < ARENA.y || pr.y > ARENA.y + ARENA.h + 60;
    if (Math.hypot(pr.x - p.x, pr.y - p.y) < PLAYER_R + 7) {
      hurtPlayer(s, 12, pr.x, pr.y);
      s.projectiles.splice(i, 1);
    } else if (pr.ttl <= 0 || out) {
      s.projectiles.splice(i, 1);
    }
  }
}

export function setCamera(s: GameState, cx: number, cy: number, smooth: number): void {
  const clampAxis = (c: number, view: number, world: number) =>
    view >= world ? (world - view) / 2 : Math.max(0, Math.min(world - view, c - view / 2));
  const tx = clampAxis(cx, s.view.w, WORLD_W);
  const ty = clampAxis(cy, s.view.h, WORLD_H);
  s.cam.x += (tx - s.cam.x) * smooth;
  s.cam.y += (ty - s.cam.y) * smooth;
}

/** Puts the player back in the village with full health; progress is kept. */
export function respawn(s: GameState): void {
  const p = s.player;
  p.x = PLAYER_START.x;
  p.y = PLAYER_START.y;
  p.hp = maxHpForLevel(p.level);
  p.invuln = 2;
  p.kx = 0;
  p.ky = 0;
  p.attackT = 0;
  s.projectiles.length = 0;
  s.mode = "playing";
  s.dialogue = null;
  setCamera(s, p.x, p.y, 1);
  writeSave(s);
}

export function update(s: GameState, input: Input, dt: number): void {
  const pressed = input.pressed;
  if (pressed.has("pause")) {
    if (s.mode === "playing" || s.mode === "dialogue") {
      if (s.mode === "playing") {
        s.mode = "paused";
        writeSave(s);
      }
    } else if (s.mode === "paused") {
      s.mode = "playing";
    }
  }
  if (s.mode === "paused") {
    pressed.clear();
    return;
  }

  s.time += dt;
  for (const t of s.toasts) t.ttl -= dt;
  s.toasts = s.toasts.filter((t) => t.ttl > 0);
  if (s.banner) {
    s.banner.ttl -= dt;
    if (s.banner.ttl <= 0) s.banner = null;
  }
  for (const f of s.floaters) {
    f.ttl -= dt;
    f.y -= 30 * dt;
  }
  s.floaters = s.floaters.filter((f) => f.ttl > 0);
  for (const pt of s.particles) {
    pt.ttl -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.94;
    pt.vy *= 0.94;
  }
  s.particles = s.particles.filter((pt) => pt.ttl > 0);
  s.shake = Math.max(0, s.shake - dt);

  if (s.mode === "dialogue") {
    if (pressed.has("interact") || pressed.has("attack")) advanceDialogue(s);
    pressed.clear();
    return;
  }
  if (s.mode !== "playing") {
    pressed.clear();
    return;
  }

  const p = s.player;
  const world = getWorld();
  const open = crystalsCollected(s.quest.stage) === 3;
  const solids = open ? world.solidsOpen : world.solidsClosed;
  s.played += dt;

  // Movement
  const mv = moveVector(input);
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    p.face = Math.atan2(mv.y, mv.x);
    p.dir = Math.abs(mv.x) > Math.abs(mv.y) ? (mv.x > 0 ? "right" : "left") : mv.y > 0 ? "down" : "up";
    p.walk += dt * 11;
  }
  const slow = p.attackT > 0 ? 0.55 : 1;
  const pos = resolve(
    p.x + (mv.x * PLAYER_SPEED * slow + p.kx) * dt,
    p.y + (mv.y * PLAYER_SPEED * slow + p.ky) * dt,
    PLAYER_R,
    solids,
  );
  p.x = pos.x;
  p.y = pos.y;
  const kdecay = Math.exp(-10 * dt);
  p.kx *= kdecay;
  p.ky *= kdecay;
  p.invuln = Math.max(0, p.invuln - dt);
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.attackT = Math.max(0, p.attackT - dt);

  // Combat
  if (attackDown(input) && p.attackCd <= 0) {
    p.attackT = ATTACK_TIME;
    p.attackCd = ATTACK_CD;
    p.swingId += 1;
    s.sfx.push("swing");
  }
  if (p.attackT > 0) {
    const atk = attackForLevel(p.level);
    for (const e of s.enemies) {
      if (!e.alive || e.lastSwing === p.swingId) continue;
      const dx = e.x - p.x;
      const dy = e.y - 6 - p.y;
      const d = Math.hypot(dx, dy);
      if (d > ATTACK_RANGE + e.r) continue;
      let diff = Math.atan2(dy, dx) - p.face;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) > ATTACK_ARC && d > e.r + 14) continue;
      e.lastSwing = p.swingId;
      damageEnemy(s, e, atk + Math.floor(Math.random() * 4));
    }
  }

  if (pressed.has("potion")) {
    const max = maxHpForLevel(p.level);
    if (p.potions <= 0) {
      toast(s, "لا تملك جرعات شفاء", "warn");
      s.sfx.push("deny");
    } else if (p.hp >= max) {
      toast(s, "صحتك كاملة");
    } else {
      p.potions -= 1;
      p.hp = Math.min(max, p.hp + POTION_HEAL);
      s.floaters.push({ x: p.x, y: p.y - 26, text: `+${POTION_HEAL}`, color: "#8cf5a0", ttl: 0.9 });
      burst(s, p.x, p.y - 8, "#8cf5a0", 12);
      s.sfx.push("potion");
    }
  }
  if (pressed.has("interact")) interact(s);
  pressed.clear();
  if (s.mode !== "playing") return;

  // Herbs and dropped loot
  if (s.quest.stage === "herbs") {
    HERBS.forEach((h, i) => {
      if (Math.hypot(h.x - p.x, h.y - p.y) > 26) return;
      const res = collectHerb(s.quest, i);
      if (res === "ignored") return;
      burst(s, h.x, h.y - 6, "#b9f7ff", 14);
      s.sfx.push("pickup");
      if (res === "completed") {
        toast(s, "جمعت كل أعشاب القمر! الآن اهزم وحوش الهلام", "good");
        s.sfx.push("quest");
        giveXp(s, 30);
      }
      writeSave(s);
    });
  }
  for (let i = s.pickups.length - 1; i >= 0; i--) {
    const pk = s.pickups[i];
    if (!pk) continue;
    pk.t += dt;
    if (pk.t > 0.25 && Math.hypot(pk.x - p.x, pk.y - p.y) < 26) {
      if (pk.kind === "coin") {
        p.coins += pk.amount;
        s.floaters.push({ x: pk.x, y: pk.y - 12, text: `+${pk.amount}`, color: "#ffd95a", ttl: 0.8 });
        s.sfx.push("coin");
      } else {
        p.potions += 1;
        s.floaters.push({ x: pk.x, y: pk.y - 12, text: "+جرعة", color: "#ff8fb1", ttl: 0.9 });
        s.sfx.push("pickup");
      }
      s.pickups.splice(i, 1);
    } else if (pk.t > 40) {
      s.pickups.splice(i, 1);
    }
  }

  s.bossActive = s.quest.stage === "boss" && inArena(p);
  updateEnemies(s, dt);

  if (s.winTimer > 0) {
    s.winTimer -= dt;
    if (s.winTimer <= 0) s.mode = "victory";
  }

  s.zone = zoneAt(p.x, p.y).id;
  setCamera(s, p.x, p.y, 1 - Math.exp(-7 * dt));

  s.saveTimer += dt;
  if (s.saveTimer > 4 && s.mode === "playing") {
    s.saveTimer = 0;
    writeSave(s);
  }
}
