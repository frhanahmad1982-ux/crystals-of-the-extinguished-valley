import { Coins, FlaskConical, Gem, Heart, Pause, Skull, Sparkles, Volume2, VolumeX } from "lucide-react";
import type { RefObject } from "react";

import type { Ui } from "@/game/ui";

interface HudProps {
  ui: Ui;
  miniRef: RefObject<HTMLCanvasElement | null>;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onAdvance: () => void;
  touch: boolean;
}

function Bar({ value, max, tone }: { value: number; max: number; tone: "hp" | "xp" | "boss" }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const fill = tone === "hp" ? "bg-hp" : tone === "xp" ? "bg-xp" : "bg-boss";
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-background/80 ring-1 ring-border">
      <div className={`h-full rounded-full transition-[width] duration-200 ${fill}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

const TOAST_TONE = {
  info: "border-border",
  good: "border-accent text-accent",
  warn: "border-primary text-primary",
} as const;

export function Hud({ ui, miniRef, muted, onPause, onToggleMute, onAdvance, touch }: HudProps) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col p-2 sm:p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 md:grid-cols-[auto_minmax(0,1fr)_auto]">
        {/* Player stats */}
        <section
          aria-label="حالة اللاعب"
          className="game-panel w-full max-w-[250px] rounded-xl p-2 text-xs sm:p-3 sm:text-sm"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-display text-base text-primary-foreground">
              {ui.level}
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5">
                <Heart className="h-3.5 w-3.5 shrink-0 text-hp" aria-hidden />
                <Bar value={ui.hp} max={ui.maxHp} tone="hp" />
                <span className="shrink-0 tabular-nums" data-testid="hp">
                  {ui.hp}/{ui.maxHp}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-xp" aria-hidden />
                <Bar value={ui.xp} max={ui.xpNeed} tone="xp" />
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {ui.xp}/{ui.xpNeed}
                </span>
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 font-bold">
            <span className="text-muted-foreground">المستوى {ui.level}</span>
            <span className="flex items-center gap-1" title="العملات">
              <Coins className="h-4 w-4 text-primary" aria-hidden />
              <span data-testid="coins">{ui.coins}</span>
            </span>
            <span className="flex items-center gap-1" title="جرعات الشفاء">
              <FlaskConical className="h-4 w-4 text-hp" aria-hidden />
              <span data-testid="potions">{ui.potions}</span>
            </span>
            <span className="flex items-center gap-1" title="البلّورات">
              <Gem className="h-4 w-4 text-crystal" aria-hidden />
              <span data-testid="crystals">{ui.crystals}/3</span>
            </span>
          </div>
        </section>

        {/* Current objective */}
        <section
          aria-label="المهمة الحالية"
          className="game-panel order-3 col-span-2 justify-self-center rounded-xl px-3 py-1.5 text-center md:order-none md:col-span-1 md:px-4 md:py-2"
        >
          <p className="text-[10px] font-bold text-primary sm:text-xs">المهمة الحالية</p>
          <p className="text-sm font-bold sm:text-base" data-testid="objective">
            {ui.objective}
            {ui.progress && (
              <span className="ms-2 rounded-md bg-primary px-1.5 py-0.5 text-xs text-primary-foreground tabular-nums">
                {ui.progress}
              </span>
            )}
          </p>
        </section>

        {/* Minimap and buttons */}
        <section className="flex flex-col items-end gap-1.5">
          <div className="game-panel overflow-hidden rounded-xl p-1">
            <canvas
              ref={miniRef}
              width={280}
              height={210}
              aria-label="الخريطة المصغّرة"
              className="block h-[66px] w-[88px] rounded-lg sm:h-[105px] sm:w-[140px]"
            />
            <p className="pt-0.5 text-center text-[10px] font-bold text-muted-foreground sm:text-xs">{ui.zone}</p>
          </div>
          <div className="pointer-events-auto flex gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
              className="game-panel flex h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="إيقاف مؤقت"
              className="game-panel flex h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>

      {ui.boss && (
        <section aria-label="صحة ملك الظلال" className="game-panel mx-auto mt-2 w-full max-w-md rounded-xl px-3 py-2">
          <div className="mb-1 flex items-center justify-between text-sm font-bold">
            <span className="flex items-center gap-1.5">
              <Skull className="h-4 w-4 text-boss" aria-hidden /> ملك الظلال
            </span>
            <span className="tabular-nums text-muted-foreground">
              {ui.boss.hp}/{ui.boss.max}
            </span>
          </div>
          <Bar value={ui.boss.hp} max={ui.boss.max} tone="boss" />
        </section>
      )}

      <div className="mt-2 flex flex-col items-center gap-1.5" aria-live="polite">
        {ui.banner && (
          <p className="title-glow animate-in zoom-in-75 fade-in rounded-2xl border-2 border-primary bg-card/90 px-5 py-2 text-center font-display text-xl text-primary sm:text-3xl">
            {ui.banner}
          </p>
        )}
        {ui.toasts.map((t) => (
          <p
            key={t.id}
            className={`game-panel animate-in fade-in slide-in-from-top-2 rounded-lg px-3 py-1 text-center text-xs font-bold sm:text-sm ${TOAST_TONE[t.kind]}`}
          >
            {t.text}
          </p>
        ))}
      </div>

      {ui.dialogue && (
        <button
          type="button"
          onClick={onAdvance}
          className="game-panel pointer-events-auto mx-auto mt-auto mb-2 w-full max-w-2xl rounded-2xl p-4 text-start sm:mb-6 sm:p-5"
        >
          <span className="mb-1 flex items-center justify-between gap-3">
            <span className="font-display text-lg text-primary sm:text-xl">{ui.dialogue.speaker}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {ui.dialogue.index}/{ui.dialogue.total}
            </span>
          </span>
          <span className="block text-base leading-relaxed sm:text-lg" data-testid="dialogue-line">
            {ui.dialogue.line}
          </span>
          <span className="mt-2 block text-xs font-bold text-accent">
            {touch ? "اضغط هنا للمتابعة" : "اضغط E أو Space للمتابعة"}
          </span>
        </button>
      )}
    </div>
  );
}
