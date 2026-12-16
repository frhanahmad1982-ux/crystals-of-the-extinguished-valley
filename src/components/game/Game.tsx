import { useCallback, useEffect, useRef, useState } from "react";

import { initAudio, play, setMuted } from "@/game/audio";
import { attachKeyboard, createInput } from "@/game/input";
import { buildGround, render, renderMinimap } from "@/game/render";
import { clearSave, loadSave, newGame, writeSave, type GameState } from "@/game/state";
import { snapshot, type Ui } from "@/game/ui";
import { respawn, setCamera, update } from "@/game/update";
import { getWorld } from "@/game/world";

import { Hud } from "./Hud";
import { GameOverOverlay, PauseOverlay, StartMenu, VictoryOverlay } from "./Overlays";
import { TouchControls } from "./TouchControls";

const MUTE_KEY = "wadi-crystals-muted";

function demoState(): GameState {
  const s = newGame(null);
  s.mode = "paused";
  return s;
}

export function Game() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const screenRef = useRef<"menu" | "game">("menu");
  const lastUi = useRef("");
  const [input] = useState(createInput);
  const [screen, setScreen] = useState<"menu" | "game">("menu");
  const [ui, setUi] = useState<Ui | null>(null);
  const [hasSave, setHasSave] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [touch, setTouch] = useState(false);

  // Browser-only setup: saved game, mute preference, touch detection.
  useEffect(() => {
    setHasSave(loadSave() !== null);
    try {
      const m = window.localStorage.getItem(MUTE_KEY) === "1";
      setMutedState(m);
      setMuted(m);
    } catch {
      // Storage blocked: keep sound on.
    }
    if (window.matchMedia("(pointer: coarse)").matches) setTouch(true);
    const onTouch = () => setTouch(true);
    window.addEventListener("touchstart", onTouch, { once: true, passive: true });
    return () => window.removeEventListener("touchstart", onTouch);
  }, []);

  // Main loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !container || !ctx) return;

    const world = getWorld();
    const ground = buildGround();
    stateRef.current ??= demoState();
    const view = { w: 800, h: 600, zoom: 1, dpr: 1 };

    const resize = () => {
      view.dpr = Math.min(window.devicePixelRatio || 1, 2);
      view.w = Math.max(1, container.clientWidth);
      view.h = Math.max(1, container.clientHeight);
      view.zoom = Math.max(0.85, Math.min(2.2, Math.min(view.w, view.h) / 440));
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    const detachKeys = attachKeyboard(input, () => {
      const m = stateRef.current?.mode;
      return screenRef.current === "game" && (m === "playing" || m === "dialogue" || m === "paused");
    });
    const onHide = () => {
      const s = stateRef.current;
      if (document.hidden && s && screenRef.current === "game" && s.mode === "playing") {
        s.mode = "paused";
        writeSave(s);
      }
    };
    document.addEventListener("visibilitychange", onHide);

    let raf = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const s = stateRef.current;
      if (!s) return;
      s.view.w = view.w / view.zoom;
      s.view.h = view.h / view.zoom;

      if (screenRef.current === "menu") {
        // A slow fly-over of the village behind the start menu.
        s.time += dt;
        setCamera(s, 1600 + Math.cos(s.time * 0.12) * 260, 1680 + Math.sin(s.time * 0.12) * 160, 1);
        input.pressed.clear();
      } else {
        update(s, input, dt);
        for (const name of s.sfx) play(name);
        s.sfx.length = 0;
      }
      render(ctx, s, world, ground, view);

      if (screenRef.current === "game") {
        const mini = miniRef.current?.getContext("2d");
        if (mini && frame % 5 === 0) renderMinimap(mini, s, 140, 105, 2);
        const next = snapshot(s);
        const key = JSON.stringify(next);
        if (key !== lastUi.current) {
          lastUi.current = key;
          setUi(next);
        }
      }
      frame += 1;
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      detachKeys();
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [input]);

  const begin = useCallback(
    (fresh: boolean) => {
      initAudio();
      if (fresh) clearSave();
      const s = newGame(fresh ? null : loadSave());
      const prev = stateRef.current;
      if (prev) s.view = { ...prev.view };
      setCamera(s, s.player.x, s.player.y, 1);
      input.pressed.clear();
      input.keys.clear();
      stateRef.current = s;
      lastUi.current = "";
      setUi(snapshot(s));
      screenRef.current = "game";
      setScreen("game");
      writeSave(s);
    },
    [input],
  );

  const toMenu = useCallback(() => {
    const s = stateRef.current;
    if (s) writeSave(s);
    setHasSave(loadSave() !== null);
    const demo = demoState();
    if (s) demo.view = { ...s.view };
    stateRef.current = demo;
    screenRef.current = "menu";
    setScreen("menu");
    setUi(null);
  }, []);

  const toggleMute = useCallback(() => {
    initAudio();
    setMutedState((m) => {
      const next = !m;
      setMuted(next);
      try {
        window.localStorage.setItem(MUTE_KEY, next ? "1" : "0");
      } catch {
        // Preference just won't persist.
      }
      return next;
    });
  }, []);

  const inGame = screen === "game" && ui !== null;

  return (
    <main
      ref={containerRef}
      className="fixed inset-0 touch-none overflow-hidden bg-background select-none"
      style={{ height: "100dvh" }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-label="عالم اللعبة" />

      {inGame && (
        <>
          <Hud
            ui={ui}
            miniRef={miniRef}
            muted={muted}
            touch={touch}
            onPause={() => input.pressed.add("pause")}
            onToggleMute={toggleMute}
            onAdvance={() => input.pressed.add("interact")}
          />
          {touch && ui.mode === "playing" && <TouchControls input={input} potions={ui.potions} />}
          {ui.mode === "paused" && (
            <PauseOverlay
              muted={muted}
              onResume={() => input.pressed.add("pause")}
              onMenu={toMenu}
              onNewGame={() => begin(true)}
              onToggleMute={toggleMute}
            />
          )}
          {ui.mode === "gameover" && (
            <GameOverOverlay
              onRespawn={() => {
                if (stateRef.current) respawn(stateRef.current);
              }}
              onMenu={toMenu}
            />
          )}
          {ui.mode === "victory" && <VictoryOverlay ui={ui} onAgain={() => begin(true)} onMenu={toMenu} />}
        </>
      )}

      {screen === "menu" && (
        <StartMenu
          hasSave={hasSave}
          muted={muted}
          touch={touch}
          onStart={() => begin(true)}
          onContinue={() => begin(false)}
          onToggleMute={toggleMute}
        />
      )}
    </main>
  );
}
