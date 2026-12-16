export type Stage =
  | "talk"
  | "herbs"
  | "slimes"
  | "crystal1"
  | "skeletons"
  | "crystal2"
  | "spirits"
  | "crystal3"
  | "boss"
  | "won";

export type EnemyKind = "slime" | "skeleton" | "spirit" | "boss";
export type Dir = "up" | "down" | "left" | "right";
export type Mode = "playing" | "dialogue" | "paused" | "gameover" | "victory";
export type Action = "attack" | "interact" | "potion" | "pause";
export type Sfx =
  | "swing"
  | "hit"
  | "hurt"
  | "pickup"
  | "coin"
  | "potion"
  | "level"
  | "quest"
  | "crystal"
  | "death"
  | "boss"
  | "talk"
  | "deny"
  | "victory";

export interface Vec {
  x: number;
  y: number;
}

export interface Player {
  x: number;
  y: number;
  face: number;
  dir: Dir;
  moving: boolean;
  walk: number;
  hp: number;
  level: number;
  xp: number;
  coins: number;
  potions: number;
  invuln: number;
  attackT: number;
  attackCd: number;
  swingId: number;
  kx: number;
  ky: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  r: number;
  alive: boolean;
  respawn: number;
  flash: number;
  t: number;
  kx: number;
  ky: number;
  lastSwing: number;
  wanderX: number;
  wanderY: number;
  wanderT: number;
  state: "idle" | "chase" | "windup" | "dash" | "cast";
  timer: number;
  cd1: number;
  cd2: number;
  dx: number;
  dy: number;
  faceLeft: boolean;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
}

export interface Pickup {
  id: number;
  kind: "coin" | "potion";
  x: number;
  y: number;
  amount: number;
  t: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
  max: number;
  color: string;
  size: number;
}

export interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
}

export interface Toast {
  id: number;
  text: string;
  kind: "info" | "good" | "warn";
  ttl: number;
}

export interface Dialogue {
  speaker: string;
  lines: string[];
  index: number;
  after: "elder" | null;
}
