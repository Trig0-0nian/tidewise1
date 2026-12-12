"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Prefs } from "@/lib/types";
import { useStore } from "./store";
import { Icon, Switch } from "./ui";

const THEMES: { id: Prefs["theme"]; label: string; sw: [string, string, string] }[] = [
  { id: "night", label: "Night", sw: ["#06151b", "#e9f4f5", "#6fe0cf"] },
  { id: "paper", label: "Paper", sw: ["#f3eee4", "#10262d", "#0a6b70"] },
  { id: "contrast", label: "High contrast", sw: ["#000000", "#ffffff", "#ffe600"] },
];

const FONTS: { id: Prefs["font"]; label: string; family: string; note: string }[] = [
  { id: "default", label: "Standard", family: "var(--font-body)", note: "Instrument Sans with Fraunces headings" },
  { id: "atkinson", label: "Atkinson Hyperlegible", family: "'Atkinson Hyperlegible'", note: "Distinct letterforms, designed for low vision" },
  { id: "lexend", label: "Lexend", family: "'Lexend Variable'", note: "Wider spacing, shown to ease reading fluency" },
];

function Group({ title, children, id }: { title: string; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="border-t border-line py-6 first:border-t-0 first:pt-0">
      <h3 id={id} className="eyebrow mb-4">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function ComfortPanel() {
  const { comfortOpen, setComfortOpen, prefs, setPrefs, tasks, checkins, loadSample, clearSample, eraseAll, reduced } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasSample = tasks.some((t) => t.isSample) || checkins.some((c) => c.isSample);

  useEffect(() => {
    if (!comfortOpen) {
      setConfirm(false);
      return;
    }
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    el?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setComfortOpen(false);
        return;
      }
      if (e.key !== "Tab" || !el) return;
      const f = [...el.querySelectorAll<HTMLElement>("button, a[href], input, [tabindex]:not([tabindex='-1'])")].filter(
        (x) => !x.hasAttribute("disabled"),
      );
      if (f.length === 0) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [comfortOpen, setComfortOpen]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {comfortOpen && (
        <div className="fixed inset-0 z-[65]">
          <motion.div
            className="absolute inset-0 bg-black/55 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setComfortOpen(false)}
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby="comfort-title"
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-bg"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 34, mass: 0.9 }}
          >
            <div className="flex items-center justify-between px-6 pb-3 pt-6">
              <div>
                <h2 id="comfort-title" className="display text-3xl">
                  Comfort
                </h2>
                <p className="mt-1 text-sm text-muted">Set it up so reading and moving around feel easy.</p>
              </div>
              <button className="btn btn-sm" onClick={() => setComfortOpen(false)} data-autofocus aria-label="Close comfort settings">
                <Icon name="x" size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 pb-10 pt-4">
              <Group title="Look" id="g-look">
                <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      role="radio"
                      aria-checked={prefs.theme === t.id}
                      onClick={() => setPrefs({ theme: t.id })}
                      className="chip !h-auto flex-col !items-start gap-2 !rounded-2xl p-3 text-left"
                    >
                      <span className="flex h-7 w-full overflow-hidden rounded-lg border border-line" aria-hidden="true">
                        <span className="flex-1" style={{ background: t.sw[0] }} />
                        <span className="w-3" style={{ background: t.sw[1] }} />
                        <span className="w-3" style={{ background: t.sw[2] }} />
                      </span>
                      <span className="text-[0.82rem]">{t.label}</span>
                    </button>
                  ))}
                </div>
              </Group>

              <Group title="Reading font" id="g-font">
                <div role="radiogroup" aria-label="Reading font" className="space-y-2">
                  {FONTS.map((f) => (
                    <button
                      key={f.id}
                      role="radio"
                      aria-checked={prefs.font === f.id}
                      onClick={() => setPrefs({ font: f.id })}
                      className="chip !h-auto w-full !justify-between !rounded-2xl px-4 py-3 text-left"
                    >
                      <span>
                        <span className="block text-base text-ink" style={{ fontFamily: f.family }}>
                          {f.label}
                        </span>
                        <span className="block text-xs text-muted">{f.note}</span>
                      </span>
                      {prefs.font === f.id && <Icon name="check" size={16} />}
                    </button>
                  ))}
                </div>
              </Group>

              <Group title="Text size" id="g-size">
                <label htmlFor="text-size" className="flex items-center justify-between text-sm">
                  <span>Size</span>
                  <span className="tnum text-muted">{prefs.textScale}%</span>
                </label>
                <input
                  id="text-size"
                  type="range"
                  min={90}
                  max={160}
                  step={10}
                  value={prefs.textScale}
                  onChange={(e) => setPrefs({ textScale: Number(e.target.value) })}
                />
              </Group>

              <Group title="Motion and feedback" id="g-motion">
                <div role="radiogroup" aria-label="Motion" className="flex flex-wrap gap-2">
                  {(
                    [
                      ["auto", "Follow my device"],
                      ["calm", "Calm: no animation"],
                      ["full", "Full motion"],
                    ] as const
                  ).map(([id, label]) => (
                    <button key={id} role="radio" aria-checked={prefs.motion === id} className="chip" onClick={() => setPrefs({ motion: id })}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="mt-2 divide-y divide-line">
                  <Switch id="sw-sound" checked={prefs.sound} onChange={(v) => setPrefs({ sound: v })} label="Soft sounds" hint="Water-drop ticks and a chime when a block ends." />
                  <Switch id="sw-haptics" checked={prefs.haptics} onChange={(v) => setPrefs({ haptics: v })} label="Vibration" hint="Light taps on phones that support it." />
                  <Switch id="sw-clock" checked={prefs.hideClock} onChange={(v) => setPrefs({ hideClock: v })} label="Hide the countdown" hint="Sessions show the water rising instead of numbers." />
                </div>
              </Group>

              <Group title="Your data" id="g-data">
                <div className="flex flex-wrap gap-2">
                  {hasSample ? (
                    <button className="btn btn-sm" disabled={busy} onClick={() => run(clearSample)}>
                      Remove sample data
                    </button>
                  ) : (
                    <button className="btn btn-sm" disabled={busy} onClick={() => run(loadSample)}>
                      Load sample semester
                    </button>
                  )}
                  <a className="btn btn-sm" href="/api/export" download>
                    <Icon name="download" size={15} /> Download my data
                  </a>
                </div>
                <div className="mt-5">
                  {confirm ? (
                    <div className="rounded-2xl border border-risk/50 p-4">
                      <p className="text-sm">This erases every task, check-in and session on this device. It can&apos;t be undone.</p>
                      <div className="mt-3 flex gap-2">
                        <button
                          className="btn btn-sm btn-danger"
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              await eraseAll();
                              setConfirm(false);
                            })
                          }
                        >
                          Erase everything
                        </button>
                        <button className="btn btn-sm" onClick={() => setConfirm(false)}>
                          Keep my data
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button className="btn btn-sm btn-quiet" onClick={() => setConfirm(true)}>
                      <Icon name="trash" size={15} /> Erase everything
                    </button>
                  )}
                </div>
              </Group>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
