import { FlaskConical, Hand, Sword } from "lucide-react";
import { useRef, type PointerEvent } from "react";

import type { Input } from "@/game/input";

const RADIUS = 46;

/** Virtual joystick and action buttons for phones and tablets. */
export function TouchControls({ input, potions }: { input: Input; potions: number }) {
  const knob = useRef<HTMLDivElement>(null);
  const active = useRef<number | null>(null);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (active.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    input.jx = dx / RADIUS;
    input.jy = dy / RADIUS;
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (active.current !== e.pointerId) return;
    active.current = null;
    input.jx = 0;
    input.jy = 0;
    if (knob.current) knob.current.style.transform = "translate(0px, 0px)";
  };

  const round =
    "pointer-events-auto flex touch-none flex-col items-center justify-center gap-0.5 rounded-full border-2 font-bold select-none active:scale-95";

  return (
    <div
      dir="ltr"
      className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] short:p-2"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        role="application"
        aria-label="عصا التحكم بالحركة"
        className="pointer-events-auto relative flex h-36 w-36 touch-none items-center justify-center rounded-full border-2 border-border bg-card/50 select-none short:h-28 short:w-28"
        onPointerDown={(e) => {
          active.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span className="absolute top-2 text-[10px] font-bold text-muted-foreground">حركة</span>
        <div ref={knob} className="h-14 w-14 rounded-full border-2 border-primary bg-primary/70 shadow-lg" />
      </div>

      <div className="grid grid-cols-2 items-end gap-3">
        <button
          type="button"
          tabIndex={-1}
          className={`${round} col-start-2 h-16 w-16 justify-self-end border-hp bg-card/80 text-xs text-foreground`}
          onPointerDown={(e) => {
            e.preventDefault();
            input.pressed.add("potion");
          }}
        >
          <FlaskConical className="h-5 w-5 text-hp" aria-hidden />
          جرعة {potions}
        </button>
        <button
          type="button"
          tabIndex={-1}
          className={`${round} h-16 w-16 self-end border-accent bg-card/80 text-xs text-foreground`}
          onPointerDown={(e) => {
            e.preventDefault();
            input.pressed.add("interact");
          }}
        >
          <Hand className="h-5 w-5 text-accent" aria-hidden />
          تفاعل
        </button>
        <button
          type="button"
          tabIndex={-1}
          className={`${round} h-20 w-20 border-primary bg-primary text-sm text-primary-foreground`}
          onPointerDown={(e) => {
            e.preventDefault();
            input.attackHeld = true;
            input.pressed.add("attack");
          }}
          onPointerUp={() => (input.attackHeld = false)}
          onPointerCancel={() => (input.attackHeld = false)}
          onPointerLeave={() => (input.attackHeld = false)}
        >
          <Sword className="h-6 w-6" aria-hidden />
          هجوم
        </button>
      </div>
    </div>
  );
}
