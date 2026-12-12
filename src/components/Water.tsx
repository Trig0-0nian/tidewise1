"use client";

import { useCallback, useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { DEFAULT_PALETTE, WaterSim, readPalette, type Palette } from "@/lib/water";
import { tick } from "@/lib/feedback";
import { budgetFor, clamp, levelWord } from "@/lib/planner";
import { formatMinutes } from "@/lib/dates";
import { useStore } from "./store";

/** Canvas that renders a WaterSim and keeps it running only while visible. */
export function WaterCanvas({
  sim,
  level,
  driveTide = false,
  className,
}: {
  sim: WaterSim;
  level: number;
  driveTide?: boolean;
  className?: string;
}) {
  const { reduced, prefs } = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  const dirty = useRef(true);
  const reducedRef = useRef(reduced);
  const palette = useRef<Palette>(DEFAULT_PALETTE);

  useEffect(() => {
    reducedRef.current = reduced;
    dirty.current = true;
  }, [reduced]);

  useEffect(() => {
    sim.setTarget(level);
    if (reducedRef.current) sim.snap(level);
    dirty.current = true;
  }, [sim, level]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.round(r.width * dpr));
      h = Math.max(1, Math.round(r.height * dpr));
      canvas.width = w;
      canvas.height = h;
      dirty.current = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    palette.current = readPalette(canvas);
    const mo = new MutationObserver(() => {
      palette.current = readPalette(canvas);
      dirty.current = true;
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    let raf = 0;
    let last = performance.now();
    let lastTide = -1;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = (now - last) / 1000;
      last = now;
      if (document.hidden) return;
      const isReduced = reducedRef.current;
      if (isReduced && !dirty.current) return;
      sim.step(dt, isReduced);
      sim.draw(ctx, w, h, dpr, palette.current, now / 1000, isReduced);
      dirty.current = false;
      if (driveTide && Math.abs(sim.level - lastTide) > 0.003) {
        lastTide = sim.level;
        const t = clamp((sim.level - 0.04) / 0.92, 0, 1);
        document.documentElement.style.setProperty("--tide", t.toFixed(3));
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
    };
  }, [sim, driveTide, prefs.theme]);

  return <canvas ref={ref} className={className} aria-hidden="true" style={{ width: "100%", height: "100%", display: "block" }} />;
}

const toLevel = (v: number) => 0.04 + (v / 100) * 0.92;

/** The draggable vessel. Pointer, touch and keyboard all set the same 0 to 100 value. */
export function Vessel({
  value,
  onChange,
  onCommit,
  sim,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  onCommit: (v: number) => void;
  sim: WaterSim;
  className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const lastT = useRef(0);
  const valueRef = useRef(value);
  const lastTick = useRef(Math.round(value / 5));

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const set = useCallback(
    (v: number) => {
      const nv = clamp(Math.round(v), 0, 100);
      if (nv === valueRef.current) return;
      valueRef.current = nv;
      const bucket = Math.round(nv / 5);
      if (bucket !== lastTick.current) {
        lastTick.current = bucket;
        tick(nv);
      }
      onChange(nv);
    },
    [onChange],
  );

  const fromPointer = (e: PointerEvent) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return;
    const frac = 1 - (e.clientY - r.top) / r.height;
    set(((frac - 0.04) / 0.92) * 100);
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    wrap.current?.setPointerCapture(e.pointerId);
    dragging.current = true;
    lastX.current = e.clientX;
    lastT.current = performance.now();
    const r = wrap.current?.getBoundingClientRect();
    if (r) sim.splash((e.clientX - r.left) / r.width, 7);
    fromPointer(e);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const now = performance.now();
    const dt = Math.max(8, now - lastT.current);
    sim.kick(((e.clientX - lastX.current) / dt) * 0.35);
    lastX.current = e.clientX;
    lastT.current = now;
    fromPointer(e);
  };
  const up = () => {
    if (!dragging.current) return;
    dragging.current = false;
    onCommit(valueRef.current);
  };

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 20, PageDown: -20 };
    let next: number | null = null;
    if (e.key in steps) next = valueRef.current + steps[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 100;
    if (next === null) return;
    e.preventDefault();
    set(next);
    sim.splash(0.5, 4);
  };

  const b = budgetFor(value);
  return (
    <div
      ref={wrap}
      role="slider"
      tabIndex={0}
      aria-label="How much you have today"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={`${levelWord(value)}. ${b === 0 ? "Rest is the plan" : `About ${formatMinutes(b)} of focus`}.`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      onKeyUp={(e) => {
        if (e.key.startsWith("Arrow") || e.key.startsWith("Page") || e.key === "Home" || e.key === "End") onCommit(valueRef.current);
      }}
      className={`relative cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing ${className ?? ""}`}
      style={{
        borderRadius: "2.6rem 2.6rem 3.2rem 3.2rem",
        border: "1px solid var(--line)",
        background: "color-mix(in oklab, var(--bg-2) 70%, transparent)",
        boxShadow: "inset 0 0 0 6px color-mix(in oklab, var(--ink) 3%, transparent), var(--shadow)",
      }}
    >
      <WaterCanvas sim={sim} level={toLevel(value)} driveTide />
      {/* ruler */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-[4%] left-3 flex flex-col justify-between py-0 text-[10px] font-semibold tracking-wider text-ink/70">
        {[100, 75, 50, 25, 0].map((n) => (
          <div key={n} className="flex items-center gap-1.5">
            <span className="block h-px w-3 bg-current opacity-70" />
            <span className="tnum opacity-0 transition-opacity md:opacity-60">{n === 100 ? "full" : n === 0 ? "empty" : ""}</span>
          </div>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/3"
        style={{ background: "linear-gradient(180deg, color-mix(in oklab, var(--ink) 9%, transparent), transparent)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-0 right-0 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-ink/70"
      >
        drag the water
      </div>
    </div>
  );
}
