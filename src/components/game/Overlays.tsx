import { Home, Play, RotateCcw, Skull, Trophy, Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";

import { formatTime, type Ui } from "@/game/ui";

const primaryBtn =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-base font-extrabold text-primary-foreground shadow-lg transition hover:brightness-110 active:scale-[0.98] short:py-2";
const ghostBtn =
  "flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-5 py-2.5 text-sm font-bold text-secondary-foreground transition hover:brightness-125 active:scale-[0.98] short:py-1.5";

function Shell({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-scrim p-3 backdrop-blur-xs sm:p-6"
    >
      {children}
    </div>
  );
}

function MuteButton({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className={ghostBtn}>
      {muted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
      {muted ? "الصوت: مكتوم" : "الصوت: يعمل"}
    </button>
  );
}

const CONTROLS: readonly { keys: string; label: string }[] = [
  { keys: "W A S D / الأسهم", label: "الحركة" },
  { keys: "Space / J", label: "هجوم بالسيف" },
  { keys: "E", label: "تفاعل وحوار" },
  { keys: "Q", label: "جرعة شفاء" },
  { keys: "P / Esc", label: "إيقاف مؤقت" },
];

interface MenuProps {
  hasSave: boolean;
  muted: boolean;
  touch: boolean;
  onStart: () => void;
  onContinue: () => void;
  onToggleMute: () => void;
}

export function StartMenu({ hasSave, muted, touch, onStart, onContinue, onToggleMute }: MenuProps) {
  return (
    <Shell label="القائمة الرئيسية">
      <div className="game-panel m-auto grid w-full max-w-3xl gap-4 rounded-3xl p-5 sm:p-8 short:max-w-none short:grid-cols-2 short:gap-4 short:p-4">
        <div className="text-center short:text-start">
          <p className="text-xs font-bold tracking-wide text-accent sm:text-sm">مغامرة في وادي النور</p>
          <h1 className="title-glow mt-1 font-display text-4xl leading-tight text-primary sm:text-6xl short:text-3xl">
            بلّورات الوادي المنطفئ
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-foreground sm:text-base short:mx-0 short:mt-2 short:text-xs">
            في ليلةٍ بلا قمر سُرقت بلّورات النور الثلاث من قرية نورا. أنت الحارس الشاب: اعبر الغابة والكهف
            وشاطئ البحيرة، واستعِد البلّورات قبل أن يُطفئ ملك الظلال الوادي إلى الأبد.
          </p>
        </div>

        <div className="flex flex-col gap-3 short:gap-2">
          <ul className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-3 sm:text-sm short:grid-cols-2">
            {CONTROLS.map((c) => (
              <li key={c.label} className="rounded-lg bg-muted px-2 py-1.5 text-center short:py-1">
                <span dir="ltr" className="block font-bold text-primary">
                  {c.keys}
                </span>
                <span className="text-muted-foreground">{c.label}</span>
              </li>
            ))}
            <li className="rounded-lg bg-muted px-2 py-1.5 text-center short:py-1">
              <span className="block font-bold text-primary">{touch ? "اللمس" : "الهاتف"}</span>
              <span className="text-muted-foreground">عصا تحكم وأزرار</span>
            </li>
          </ul>

          <div className="mx-auto flex w-full max-w-sm flex-col gap-2 short:max-w-none">
            {hasSave && (
              <button type="button" onClick={onContinue} className={primaryBtn}>
                <Play className="h-5 w-5" aria-hidden /> متابعة اللعب
              </button>
            )}
            <button type="button" onClick={onStart} className={hasSave ? ghostBtn : primaryBtn}>
              {hasSave ? <RotateCcw className="h-4 w-4" aria-hidden /> : <Play className="h-5 w-5" aria-hidden />}
              {hasSave ? "لعبة جديدة (يمحو التقدّم المحفوظ)" : "ابدأ المغامرة"}
            </button>
            <MuteButton muted={muted} onToggle={onToggleMute} />
          </div>
        </div>
      </div>
    </Shell>
  );
}

interface PauseProps {
  muted: boolean;
  onResume: () => void;
  onMenu: () => void;
  onNewGame: () => void;
  onToggleMute: () => void;
}

export function PauseOverlay({ muted, onResume, onMenu, onNewGame, onToggleMute }: PauseProps) {
  return (
    <Shell label="إيقاف مؤقت">
      <div className="game-panel m-auto flex w-full max-w-sm flex-col gap-2 rounded-3xl p-6 text-center short:p-4">
        <h2 className="title-glow font-display text-4xl text-primary short:text-2xl">إيقاف مؤقت</h2>
        <p className="mb-2 text-sm text-muted-foreground short:mb-0">تقدّمك محفوظ تلقائيًا.</p>
        <button type="button" onClick={onResume} className={primaryBtn}>
          <Play className="h-5 w-5" aria-hidden /> متابعة
        </button>
        <MuteButton muted={muted} onToggle={onToggleMute} />
        <button type="button" onClick={onMenu} className={ghostBtn}>
          <Home className="h-4 w-4" aria-hidden /> القائمة الرئيسية
        </button>
        <button type="button" onClick={onNewGame} className={ghostBtn}>
          <RotateCcw className="h-4 w-4" aria-hidden /> لعبة جديدة (يمحو التقدّم)
        </button>
      </div>
    </Shell>
  );
}

export function GameOverOverlay({ onRespawn, onMenu }: { onRespawn: () => void; onMenu: () => void }) {
  return (
    <Shell label="انتهت المحاولة">
      <div className="game-panel m-auto flex w-full max-w-sm flex-col gap-2 rounded-3xl p-6 text-center short:p-4">
        <Skull className="mx-auto h-12 w-12 text-hp short:h-8 short:w-8" aria-hidden />
        <h2 className="font-display text-4xl text-hp short:text-2xl">سقطتَ في المعركة</h2>
        <p className="mb-2 text-sm text-muted-foreground short:mb-0">
          الظلال لم تنتصر بعد. ستنهض في قرية نورا بكامل صحتك، ومهمّتك محفوظة.
        </p>
        <button type="button" onClick={onRespawn} className={primaryBtn}>
          <RotateCcw className="h-5 w-5" aria-hidden /> انهض وحاول مجددًا
        </button>
        <button type="button" onClick={onMenu} className={ghostBtn}>
          <Home className="h-4 w-4" aria-hidden /> القائمة الرئيسية
        </button>
      </div>
    </Shell>
  );
}

export function VictoryOverlay({ ui, onAgain, onMenu }: { ui: Ui; onAgain: () => void; onMenu: () => void }) {
  const stats = [
    { label: "المستوى", value: String(ui.level) },
    { label: "العملات", value: String(ui.coins) },
    { label: "الأعداء المهزومون", value: String(ui.kills) },
    { label: "وقت اللعب", value: formatTime(ui.played) },
  ];
  return (
    <Shell label="النصر">
      <div className="game-panel m-auto flex w-full max-w-md flex-col gap-3 rounded-3xl p-6 text-center short:gap-2 short:p-4">
        <Trophy className="mx-auto h-12 w-12 text-primary short:hidden" aria-hidden />
        <h2 className="title-glow font-display text-4xl text-primary short:text-2xl">عاد النور إلى الوادي!</h2>
        <p className="text-sm text-foreground short:text-xs">
          هزمتَ ملك الظلال وأعدتَ البلّورات الثلاث إلى قرية نورا. سيذكر الوادي اسمك أيها الحارس.
        </p>
        <dl className="grid grid-cols-2 gap-2 short:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl bg-muted p-2">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="font-display text-2xl text-primary tabular-nums short:text-lg">{s.value}</dd>
            </div>
          ))}
        </dl>
        <button type="button" onClick={onAgain} className={primaryBtn}>
          <RotateCcw className="h-5 w-5" aria-hidden /> العب مجددًا
        </button>
        <button type="button" onClick={onMenu} className={ghostBtn}>
          <Home className="h-4 w-4" aria-hidden /> القائمة الرئيسية
        </button>
      </div>
    </Shell>
  );
}
