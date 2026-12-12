"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import { DEPTH_META } from "@/lib/depths";
import { formatDay, formatMinutes } from "@/lib/dates";
import { budgetFor, dailySeries, insights, levelWord, signals, type DayPoint } from "@/lib/planner";
import { DEPTHS, TAGS } from "@/lib/types";
import { SignalList } from "./Signals";
import { useStore } from "./store";
import { DepthGlyph, PageHead, SpringNum } from "./ui";

const N = 28;
const W = 900;
const H = 300;
const PL = 34;
const PR = 6;
const TOP = 14;
const LEVEL_H = 190;
const BAR_BASE = H - 26;
const BAR_MAX = 64;

const tagLabel = (id: string) => TAGS.find((t) => t.id === id)?.label ?? id;

function curve(pts: [number, number][]): string {
  if (pts.length === 1) return `M${pts[0][0]} ${pts[0][1]}`;
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`;
  }
  return d;
}

function Chart({ series, selected, onSelect }: { series: DayPoint[]; selected: number; onSelect: (i: number) => void }) {
  const colW = (W - PL - PR) / N;
  const cx = (i: number) => PL + (i + 0.5) * colW;
  const ly = (v: number) => TOP + (1 - v / 100) * LEVEL_H;
  const maxMin = Math.max(60, ...series.map((s) => s.minutes));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const runs: { i: number; p: [number, number] }[][] = [];
  let cur: { i: number; p: [number, number] }[] = [];
  series.forEach((s, i) => {
    if (s.level === null) {
      if (cur.length) runs.push(cur);
      cur = [];
    } else cur.push({ i, p: [cx(i), ly(s.level)] });
  });
  if (cur.length) runs.push(cur);

  const onKey = (e: KeyboardEvent, i: number) => {
    let n = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = Math.min(N - 1, i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = Math.max(0, i - 1);
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = N - 1;
    else return;
    e.preventDefault();
    onSelect(n);
    refs.current[n]?.focus();
  };

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden="true">
        <defs>
          <linearGradient id="lv-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.38" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={PL} x2={W - PR} y1={ly(v)} y2={ly(v)} stroke="var(--line)" strokeDasharray={v === 0 || v === 100 ? undefined : "2 6"} />
            <text x={PL - 8} y={ly(v) + 4} textAnchor="end" fontSize="11" fill="var(--ink-2)">
              {v}
            </text>
          </g>
        ))}

        {/* minutes */}
        {series.map((s, i) => {
          const h = (s.minutes / maxMin) * BAR_MAX;
          return (
            <g key={s.day}>
              {s.budget !== null && s.budget > 0 && (
                <rect x={cx(i) - colW * 0.3} y={BAR_BASE - (s.budget / maxMin) * BAR_MAX} width={colW * 0.6} height={(s.budget / maxMin) * BAR_MAX} rx={4} fill="none" stroke="var(--line)" />
              )}
              <motion.rect
                x={cx(i) - colW * 0.3}
                width={colW * 0.6}
                rx={4}
                fill={s.budget !== null && s.minutes > s.budget * 1.3 && s.minutes >= 30 ? "var(--warm)" : "var(--accent)"}
                opacity={i === selected ? 1 : 0.55}
                initial={{ y: BAR_BASE, height: 0 }}
                animate={{ y: BAR_BASE - h, height: h }}
                transition={{ type: "spring", stiffness: 140, damping: 18, delay: i * 0.015 }}
              />
            </g>
          );
        })}

        {/* level */}
        {runs.map((r, k) => {
          const pts = r.map((x) => x.p);
          const line = curve(pts);
          const area = `${line} L${pts[pts.length - 1][0]} ${ly(0)} L${pts[0][0]} ${ly(0)} Z`;
          return (
            <g key={k}>
              {pts.length > 1 && (
                <motion.path d={area} fill="url(#lv-fill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.8 }} />
              )}
              {pts.length > 1 && (
                <motion.path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: "easeOut" }} />
              )}
            </g>
          );
        })}
        {series.map((s, i) =>
          s.level === null ? null : (
            <motion.circle
              key={s.day}
              cx={cx(i)}
              cy={ly(s.level)}
              fill={i === selected ? "var(--accent)" : "var(--bg)"}
              stroke="var(--accent)"
              strokeWidth="2.2"
              animate={{ r: i === selected ? 7 : 3.6 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
            />
          ),
        )}
        {[0, 7, 14, 21, 27].map((i) => (
          <text key={i} x={cx(i)} y={H - 4} textAnchor={i === 0 ? "start" : i === 27 ? "end" : "middle"} fontSize="11" fill="var(--ink-2)">
            {i === 27 ? "Today" : formatDay(series[i].day)}
          </text>
        ))}
        {/* selection guide */}
        <motion.line y1={TOP} y2={BAR_BASE} stroke="var(--ink)" strokeOpacity="0.25" strokeDasharray="3 4" animate={{ x1: cx(selected), x2: cx(selected) }} transition={{ type: "spring", stiffness: 400, damping: 34 }} />
      </svg>

      <div role="radiogroup" aria-label="Pick a day" className="absolute inset-0 flex" style={{ paddingLeft: `${(PL / W) * 100}%`, paddingRight: `${(PR / W) * 100}%` }}>
        {series.map((s, i) => (
          <button
            key={s.day}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="radio"
            aria-checked={i === selected}
            tabIndex={i === selected ? 0 : -1}
            aria-label={`${formatDay(s.day, "long")}: ${s.level === null ? "no check-in" : `level ${s.level}`}, ${formatMinutes(s.minutes)} focused`}
            className="h-full flex-1 rounded-md"
            onClick={() => onSelect(i)}
            onMouseEnter={() => onSelect(i)}
            onFocus={() => onSelect(i)}
            onKeyDown={(e) => onKey(e, i)}
          />
        ))}
      </div>
    </div>
  );
}

export function Log() {
  const { ready, today, checkins, sessions, loadSample } = useStore();
  const series = useMemo(() => dailySeries(checkins, sessions, today, N), [checkins, sessions, today]);
  const [sel, setSel] = useState(N - 1);
  const [busy, setBusy] = useState(false);

  const withLevel = series.filter((s) => s.level !== null);
  const avg = withLevel.length ? withLevel.reduce((a, s) => a + (s.level as number), 0) / withLevel.length : 0;
  const totalMin = series.reduce((a, s) => a + s.minutes, 0);
  const sigs = useMemo(() => [...signals(checkins, sessions, today), ...insights(checkins, today)], [checkins, sessions, today]);
  const recent = useMemo(() => sessions.filter((s) => s.day >= series[0].day), [sessions, series]);
  const byDepth = DEPTHS.map((d) => ({ d, n: recent.filter((s) => s.depth === d).length }));
  const maxDepth = Math.max(1, ...byDepth.map((b) => b.n));
  const shrinks = recent.reduce((a, s) => a + s.shrinks, 0);

  if (!ready) {
    return (
      <div>
        <PageHead eyebrow="Last four weeks" title={<>Your <em>tide log.</em></>} />
        <div className="skeleton h-80" />
      </div>
    );
  }

  if (withLevel.length < 2) {
    return (
      <div>
        <PageHead eyebrow="Last four weeks" title={<>Your <em>tide log.</em></>} />
        <div className="card p-10">
          <h2 className="display text-4xl">Nothing to chart yet.</h2>
          <p className="mt-3 max-w-md text-muted">Check in for a few days and patterns start to show: which days run high, what drags them down, when you&apos;re pushing too hard.</p>
          <button
            className="btn mt-7"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await loadSample();
              } finally {
                setBusy(false);
              }
            }}
          >
            Load sample semester
          </button>
        </div>
      </div>
    );
  }

  const s = series[sel];
  return (
    <div>
      <PageHead eyebrow="Last four weeks" title={<>Your <em>tide log.</em></>} />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Average level", node: <SpringNum value={avg} />, unit: levelWord(avg).toLowerCase() },
          { label: "Time focused", node: <SpringNum value={totalMin} format={(n) => formatMinutes(Math.round(n))} />, unit: `across ${recent.length} sessions` },
          { label: "Days checked in", node: <SpringNum value={withLevel.length} />, unit: `of ${N}` },
        ].map((st, i) => (
          <motion.div key={st.label} className="card p-6" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 26, delay: i * 0.07 }}>
            <p className="eyebrow">{st.label}</p>
            <p className="display tnum mt-3 text-5xl">{st.node}</p>
            <p className="mt-1 text-sm text-muted">{st.unit}</p>
          </motion.div>
        ))}
      </div>

      <section className="card mt-6 p-5 md:p-8" aria-labelledby="chart-h">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="chart-h" className="display text-3xl">
            Level and effort
          </h2>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 rounded bg-accent" /> level</span>
            <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-2 rounded-sm bg-accent/60" /> minutes focused</span>
            <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-2 rounded-sm bg-warm" /> pushed past budget</span>
          </p>
        </div>
        <div className="mt-5">
          <Chart series={series} selected={sel} onSelect={setSel} />
        </div>
        <div className="mt-4 rounded-2xl border border-line p-4" aria-live="polite">
          <p className="font-semibold">{formatDay(s.day, "long")}</p>
          {s.level === null ? (
            <p className="mt-1 text-sm text-muted">No check-in. {s.minutes > 0 ? `You still logged ${formatMinutes(s.minutes)}.` : ""}</p>
          ) : (
            <p className="mt-1 text-sm text-muted">
              {levelWord(s.level)} ({s.level}). Budget {budgetFor(s.level) === 0 ? "was rest" : formatMinutes(budgetFor(s.level))}, focused {formatMinutes(s.minutes)}.
              {s.tags.length > 0 && ` ${s.tags.map(tagLabel).join(", ")}.`}
            </p>
          )}
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-muted">View as a table</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 pr-4 font-medium">Day</th>
                  <th className="py-2 pr-4 font-medium">Level</th>
                  <th className="py-2 pr-4 font-medium">Focused</th>
                  <th className="py-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {[...series].reverse().map((r) => (
                  <tr key={r.day} className="border-t border-line">
                    <td className="py-2 pr-4">{formatDay(r.day)}</td>
                    <td className="tnum py-2 pr-4">{r.level ?? "–"}</td>
                    <td className="tnum py-2 pr-4">{r.minutes ? formatMinutes(r.minutes) : "–"}</td>
                    <td className="py-2 text-muted">{r.tags.map(tagLabel).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="sig-h">
          <h2 id="sig-h" className="eyebrow mb-3">
            What the log says
          </h2>
          {sigs.length > 0 ? (
            <SignalList items={sigs} />
          ) : (
            <div className="card p-6 text-muted">Nothing stands out. Steady is a good thing to be.</div>
          )}
        </section>
        <section className="card h-fit p-6" aria-labelledby="depth-h">
          <h2 id="depth-h" className="display text-2xl">
            How deep you went
          </h2>
          <ul className="mt-5 space-y-4">
            {byDepth.map((b) => (
              <li key={b.d}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <DepthGlyph depth={b.d} size={18} />
                    {DEPTH_META[b.d].name}
                  </span>
                  <span className="tnum text-muted">{b.n}</span>
                </div>
                <div className="h-2 rounded-full" style={{ background: "color-mix(in oklab, var(--ink) 9%, transparent)" }}>
                  <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${(b.n / maxDepth) * 100}%` }} transition={{ type: "spring", stiffness: 110, damping: 18 }} />
                </div>
              </li>
            ))}
          </ul>
          {shrinks > 0 && (
            <p className="mt-5 text-sm leading-relaxed text-muted">
              You made a block smaller {shrinks} {shrinks === 1 ? "time" : "times"}. That isn&apos;t failing. It&apos;s the plan adjusting to the day you had.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
