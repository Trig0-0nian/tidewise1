"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { DEPTH_META, KIND_LABEL, depthCopy, firstMove } from "@/lib/depths";
import { chime, drop, press, softChime } from "@/lib/feedback";
import { clamp } from "@/lib/planner";
import { DEPTHS, type ActiveSession, type Depth } from "@/lib/types";
import { WaterSim } from "@/lib/water";
import { useStore } from "./store";
import { DepthGlyph, Icon } from "./ui";
import { WaterCanvas } from "./Water";

const stamp = () => Date.now();

function useNow(enabled: boolean, every = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), every);
    return () => window.clearInterval(id);
  }, [enabled, every]);
  return now;
}

export function SessionHost() {
  const { active } = useStore();
  // Keep the last session around so the exit animation has something to render.
  const [last, setLast] = useState<ActiveSession | null>(active);
  if (active && active !== last) setLast(active);
  return <AnimatePresence>{active && last && <SessionView key="session" a={last} />}</AnimatePresence>;
}

/** Draggable three-stop depth control. Release with speed and it flings to the next stop. */
function DepthSwitch({ value, onChange }: { value: Depth; onChange: (d: Depth) => void }) {
  const { reduced } = useStore();
  const track = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const x = useMotionValue(0);
  const idx = DEPTHS.indexOf(value);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.getBoundingClientRect().width / 3));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!w) return;
    if (reduced) x.set(idx * w);
    else animate(x, idx * w, { type: "spring", stiffness: 480, damping: 32 });
  }, [idx, w, x, reduced]);

  return (
    <div
      role="radiogroup"
      aria-label="How deep to go"
      className="relative rounded-full border border-line p-1"
      style={{ background: "color-mix(in oklab, var(--bg) 55%, transparent)" }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          onChange(DEPTHS[Math.min(2, idx + 1)]);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          onChange(DEPTHS[Math.max(0, idx - 1)]);
        }
      }}
    >
      <div ref={track} className="relative grid grid-cols-3">
        <motion.div aria-hidden="true" className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-accent" style={{ x }} />
        {DEPTHS.map((d) => (
          <button
            key={d}
            role="radio"
            aria-checked={value === d}
            tabIndex={value === d ? 0 : -1}
            onClick={() => onChange(d)}
            className="relative z-10 flex h-12 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors"
            style={{ color: value === d ? "var(--accent-ink)" : "var(--ink-2)" }}
          >
            <DepthGlyph depth={d} size={20} />
            {DEPTH_META[d].name}
          </button>
        ))}
        <motion.div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 z-20 w-1/3 cursor-grab touch-none active:cursor-grabbing"
          style={{ x }}
          drag="x"
          dragConstraints={{ left: 0, right: w * 2 }}
          dragElastic={0.12}
          dragMomentum={false}
          onDragEnd={(_, info) => {
            const projected = x.get() + info.velocity.x * 0.18;
            const next = clamp(Math.round(projected / (w || 1)), 0, 2);
            animate(x, next * w, { type: "spring", stiffness: 480, damping: 32, velocity: info.velocity.x });
            if (DEPTHS[next] !== value) onChange(DEPTHS[next]);
          }}
        />
      </div>
    </div>
  );
}

function Stepper({ value, onChange, min = 1, max = 240, step = 5, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; label: string }) {
  return (
    <div className="flex items-center justify-center gap-4" role="group" aria-label={label}>
      <button className="btn h-12 w-12 !p-0 text-xl" aria-label={`${step} minutes less`} onClick={() => onChange(clamp(value - step, min, max))} disabled={value <= min}>
        −
      </button>
      <div className="min-w-[7rem] text-center">
        <span className="display tnum text-6xl" aria-live="polite">
          {value}
        </span>
        <span className="ml-1.5 text-muted">min</span>
      </div>
      <button className="btn h-12 w-12 !p-0 text-xl" aria-label={`${step} minutes more`} onClick={() => onChange(clamp(value + step, min, max))} disabled={value >= max}>
        +
      </button>
    </div>
  );
}

function SessionView({ a }: { a: ActiveSession }) {
  const { tasks, patchActive, endActive, logSession, notify, prefs, reduced } = useStore();
  const task = tasks.find((t) => t.id === a.taskId) ?? null;
  const kind = task?.kind ?? "other";
  const title = task?.title ?? "Focus block";
  const [sim] = useState(() => {
    const s = new WaterSim();
    s.snap(0.05);
    return s;
  });
  const running = a.phase !== "wrap" && !(a.phase === "focus" && a.pausedAt !== null);
  const now = useNow(running || a.phase === "rest");
  const ref = useRef<HTMLDivElement>(null);

  const plannedMs = a.plannedMin * 60_000;
  const elapsedMs = a.frozenMs ?? Math.max(0, (a.pausedAt ?? now) - a.startedAt - a.pausedMs);
  const leftMs = Math.max(0, plannedMs - elapsedMs);
  const progress = clamp(elapsedMs / Math.max(1, plannedMs), 0, 1);
  const minLeft = Math.ceil(leftMs / 60_000);

  // Timer reaches zero.
  useEffect(() => {
    if (a.phase === "focus" && a.pausedAt === null && elapsedMs >= plannedMs) {
      chime();
      patchActive({ phase: "wrap", frozenMs: plannedMs });
    }
  }, [a.phase, a.pausedAt, elapsedMs, plannedMs, patchActive]);

  // Focus management and scroll lock.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);

  // Title shows time left for people who work in another tab.
  useEffect(() => {
    if (a.phase !== "focus" || prefs.hideClock) return;
    const original = document.title;
    document.title = `${minLeft} min left · Tidewise`;
    return () => {
      document.title = original;
    };
  }, [a.phase, minLeft, prefs.hideClock]);

  // Polite announcements, sparse on purpose.
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    if (a.phase !== "focus" || a.pausedAt !== null) return;
    if (minLeft > 0 && (minLeft % 5 === 0 || minLeft === 1)) setAnnounce(`${minLeft} ${minLeft === 1 ? "minute" : "minutes"} left`);
  }, [minLeft, a.phase, a.pausedAt]);

  const waterLevel = a.phase === "focus" ? 0.06 + progress * 0.8 : a.phase === "wrap" ? 0.9 : 0.5;

  const changeDepth = useCallback(
    (next: Depth) => {
      if (next === a.depth) return;
      const shrinking = DEPTHS.indexOf(next) < DEPTHS.indexOf(a.depth);
      const elapsedMin = elapsedMs / 60_000;
      const remainingMin = Math.max(0, a.plannedMin - elapsedMin);
      const tail = DEPTH_META[next].tail;
      const newRemaining = shrinking ? Math.min(remainingMin, tail) : Math.max(remainingMin, tail);
      drop();
      sim.splash(0.5, 9);
      patchActive({ depth: next, plannedMin: elapsedMin + Math.max(newRemaining, 1), shrinks: a.shrinks + (shrinking ? 1 : 0) });
    },
    [a.depth, a.plannedMin, a.shrinks, elapsedMs, patchActive, sim],
  );

  const togglePause = () => {
    press();
    if (a.pausedAt === null) patchActive({ pausedAt: stamp() });
    else patchActive({ pausedAt: null, pausedMs: a.pausedMs + (stamp() - a.pausedAt) });
  };

  const resumeFromWrap = (plannedMin: number) => {
    const f = a.frozenMs ?? 0;
    patchActive({ phase: "focus", frozenMs: null, pausedAt: null, startedAt: stamp() - f - a.pausedMs, plannedMin });
  };

  const toWrap = () => {
    patchActive({ phase: "wrap", frozenMs: elapsedMs, pausedAt: null });
  };

  // wrap state
  const [minutes, setMinutes] = useState(1);
  const [finished, setFinished] = useState(false);
  const [more, setMore] = useState(30);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (a.phase === "wrap") setMinutes(Math.max(1, Math.round((a.frozenMs ?? 0) / 60_000)));
  }, [a.phase, a.frozenMs]);

  const exhausted = task ? task.totalMinutes - task.doneMinutes - minutes <= 0 : false;

  const submit = async () => {
    setBusy(true);
    try {
      let extendBy = 0;
      if (task && !finished && exhausted) {
        const newTotal = task.doneMinutes + minutes + more;
        extendBy = Math.max(0, newTotal - task.totalMinutes);
      }
      await logSession({
        taskId: task ? task.id : null,
        depth: a.depth,
        plannedMinutes: Math.max(1, Math.round(a.plannedMin)),
        actualMinutes: minutes,
        levelAtStart: a.levelAtStart,
        shrinks: a.shrinks,
        finished,
        extendBy,
      });
      softChime();
      patchActive({ phase: "rest", restStartedAt: stamp(), logged: minutes });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };

  // rest state
  const restMs = a.breakMin * 60_000;
  const restLeft = a.restStartedAt ? Math.max(0, restMs - (now - a.restStartedAt)) : restMs;
  const restDone = a.phase === "rest" && restLeft === 0;
  const chimed = useRef(false);
  useEffect(() => {
    if (restDone && !chimed.current) {
      chimed.current = true;
      softChime();
    }
  }, [restDone]);
  const inhale = a.restStartedAt ? (now - a.restStartedAt) % 10_000 < 4000 : true;

  const copy = depthCopy(kind, a.depth);
  const showFirstMove = elapsedMs < 4 * 60_000;
  const tooShort = (a.frozenMs ?? 0) < 30_000;

  return (
    <motion.div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={a.phase === "rest" ? "Rest" : `Focus session: ${title}`}
      className="fixed inset-0 z-[62] overflow-y-auto outline-none"
      style={{ background: "var(--bg)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && a.phase === "focus") toWrap();
      }}
    >
      <div className="pointer-events-none fixed inset-0">
        <WaterCanvas sim={sim} level={waterLevel} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, color-mix(in oklab, var(--bg) 70%, transparent), transparent 55%)" }} />
      </div>
      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>

      <div className="relative mx-auto flex min-h-full max-w-2xl flex-col px-5 py-6 md:py-10">
        <AnimatePresence mode="wait">
          {a.phase === "focus" && (
            <motion.div
              key="focus"
              className="flex flex-1 flex-col"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
            >
              <div className="flex items-center justify-between">
                <span className="badge text-accent">
                  <DepthGlyph depth={a.depth} size={16} />
                  {DEPTH_META[a.depth].name} · {KIND_LABEL[kind]}
                </span>
                <button className="btn btn-sm" onClick={toWrap}>
                  Wrap up
                </button>
              </div>

              <div className="mt-10 md:mt-14">
                {task?.course && <p className="eyebrow">{task.course}</p>}
                <h2 className="display mt-2 text-[clamp(2rem,6vw,3.4rem)]">{title}</h2>
              </div>

              <div className="card mt-8 p-6" style={{ background: "color-mix(in oklab, var(--surface) 84%, transparent)" }}>
                <p className="eyebrow">For this block</p>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={a.depth}
                    className="mt-3 text-[1.12rem] leading-relaxed"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    {copy.do}
                  </motion.p>
                </AnimatePresence>
                {showFirstMove && (
                  <p className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-muted">
                    <span className="font-semibold text-ink">First move. </span>
                    {firstMove(kind, title)}
                  </p>
                )}
              </div>

              <div className="mt-8 text-center">
                {prefs.hideClock ? (
                  <p className="display-i text-2xl text-muted">{a.pausedAt !== null ? "Paused. The water is waiting." : "The water rises as you work."}</p>
                ) : (
                  <p>
                    <span className="display tnum text-[clamp(3.6rem,14vw,6.5rem)]">{minLeft}</span>
                    <span className="ml-2 text-lg text-muted">min {a.pausedAt !== null ? "· paused" : "left"}</span>
                  </p>
                )}
              </div>

              <div className="mt-auto space-y-4 pt-10">
                <DepthSwitch value={a.depth} onChange={changeDepth} />
                <p className="text-center text-xs text-muted">Stuck? Slide toward Dip. Flowing? Slide toward Dive. Both are fine.</p>
                <div className="flex gap-3">
                  <button className="btn btn-primary h-14 flex-1 text-base" onClick={togglePause}>
                    <Icon name={a.pausedAt !== null ? "play" : "pause"} size={18} />
                    {a.pausedAt !== null ? "Resume" : "Pause"}
                  </button>
                  <button className="btn h-14 flex-1 text-base" onClick={toWrap}>
                    <Icon name="check" size={18} />
                    I&apos;m done
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {a.phase === "wrap" && (
            <motion.div
              key="wrap"
              className="flex flex-1 flex-col justify-center py-10"
              initial={{ opacity: 0, scale: 0.97, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
            >
              <div className="card p-7 md:p-9" style={{ background: "color-mix(in oklab, var(--surface) 90%, transparent)" }}>
                {tooShort ? (
                  <>
                    <h2 className="display text-4xl">Barely started.</h2>
                    <p className="mt-3 text-muted">Less than half a minute in, so there&apos;s nothing to log. Want to go back to it?</p>
                    <div className="mt-8 flex gap-3">
                      <button
                        className="btn btn-primary flex-1"
                        onClick={() => resumeFromWrap(Math.max(a.plannedMin, (a.frozenMs ?? 0) / 60_000 + 5))}
                      >
                        Back to it
                      </button>
                      <button className="btn flex-1" onClick={endActive}>
                        Not now
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="eyebrow">{title}</p>
                    <h2 className="display mt-2 text-5xl md:text-6xl">That counts.</h2>
                    <p className="mt-3 text-muted">{depthCopy(kind, a.depth).done}</p>

                    <div className="mt-8">
                      <Stepper value={minutes} onChange={setMinutes} label="Minutes to log" />
                    </div>

                    {task && (
                      <fieldset className="mt-8">
                        <legend className="eyebrow mb-3">Is it finished?</legend>
                        <div className="flex gap-2" role="radiogroup" aria-label="Is this task finished?">
                          <button role="radio" aria-checked={!finished} className="chip flex-1 justify-center" onClick={() => setFinished(false)}>
                            Not yet
                          </button>
                          <button role="radio" aria-checked={finished} className="chip flex-1 justify-center" onClick={() => setFinished(true)}>
                            Yes, it&apos;s done
                          </button>
                        </div>
                        {!finished && exhausted && (
                          <div className="mt-5">
                            <p className="text-sm text-muted">That used up your estimate. About how much is left?</p>
                            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Time still needed">
                              {[15, 30, 60, 120].map((m) => (
                                <button key={m} role="radio" aria-checked={more === m} className="chip" onClick={() => setMore(m)}>
                                  {m >= 60 ? `${m / 60} h` : `${m} min`}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </fieldset>
                    )}

                    <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                      <button className="btn btn-primary h-14 flex-1 text-base" onClick={submit} disabled={busy}>
                        {busy ? "Saving…" : "Log it"}
                      </button>
                      <button
                        className="btn h-14 text-base"
                        disabled={busy}
                        onClick={() => resumeFromWrap((a.frozenMs ?? 0) / 60_000 + 10)}
                      >
                        Ten more minutes
                      </button>
                    </div>
                    <button className="btn btn-quiet btn-sm mt-3" onClick={endActive} disabled={busy}>
                      Discard this session
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          )}

          {a.phase === "rest" && (
            <motion.div
              key="rest"
              className="flex flex-1 flex-col items-center justify-center py-10 text-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              <p className="eyebrow">{a.logged} min logged</p>
              <h2 className="display mt-3 text-5xl md:text-6xl">{restDone ? "Ready when you are." : "Rest a moment."}</h2>

              <div className="relative my-12 flex h-64 w-64 items-center justify-center" aria-hidden="true">
                <motion.div
                  className="absolute inset-0 rounded-full"
                  style={{ background: "radial-gradient(circle at 35% 30%, rgb(var(--water-foam) / .85), rgb(var(--water-top) / .85) 38%, rgb(var(--water-bottom)) 100%)", boxShadow: "0 0 90px -10px rgb(var(--water-top) / .55)" }}
                  animate={reduced || restDone ? { scale: 0.85 } : { scale: [0.6, 1, 0.6] }}
                  transition={reduced || restDone ? { duration: 0 } : { duration: 10, times: [0, 0.4, 1], ease: "easeInOut", repeat: Infinity }}
                />
                <span className="relative text-lg font-semibold text-white mix-blend-normal" style={{ textShadow: "0 1px 12px rgb(0 0 0 / .45)" }}>
                  {restDone ? "" : inhale ? "Breathe in" : "Breathe out"}
                </span>
              </div>

              <p className="text-muted" role="status">
                {restDone ? "Your break's over. Water, a stretch, then whatever's next." : `${Math.ceil(restLeft / 60_000)} min of rest. Nothing to do but breathe.`}
              </p>
              <div className="mt-8 flex gap-3">
                <button className="btn btn-primary h-14 px-8 text-base" onClick={endActive}>
                  {restDone ? "Back to today" : "Skip rest"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
