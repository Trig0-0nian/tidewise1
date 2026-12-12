import type { Metadata } from "next";
import { DEPTH_META, depthCopy } from "@/lib/depths";
import { budgetFor, breakFor, maxBlock } from "@/lib/planner";
import { formatMinutes } from "@/lib/dates";
import { DEPTHS } from "@/lib/types";
import { DepthGlyph, PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Method" };

function Curve() {
  const W = 640;
  const H = 260;
  const pl = 44;
  const pb = 34;
  const pts: string[] = [];
  for (let l = 0; l <= 100; l += 1) {
    const x = pl + (l / 100) * (W - pl - 10);
    const y = 10 + (1 - budgetFor(l) / 240) * (H - pb - 10);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Focus budget in minutes against level. It rises slowly at first, then faster. Below level 10 it is zero.">
      {[0, 60, 120, 180, 240].map((m) => {
        const y = 10 + (1 - m / 240) * (H - pb - 10);
        return (
          <g key={m}>
            <line x1={pl} x2={W - 10} y1={y} y2={y} stroke="var(--line)" strokeDasharray={m ? "2 6" : undefined} />
            <text x={pl - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--ink-2)">{m === 0 ? "0" : `${m / 60} h`}</text>
          </g>
        );
      })}
      {[0, 25, 50, 75, 100].map((l) => (
        <text key={l} x={pl + (l / 100) * (W - pl - 10)} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--ink-2)">{l}</text>
      ))}
      <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" />
      <text x={W - 10} y={H - 10} textAnchor="end" fontSize="11" fill="var(--ink-2)" />
    </svg>
  );
}

export default function Page() {
  const levels = [10, 25, 40, 55, 70, 85, 100];
  return (
    <div className="pb-8">
      <PageHead eyebrow="Method" title={<>How the <em>plan</em> is made.</>} />
      <article className="prose-calm max-w-3xl">
        <p className="!text-lg">
          Tidewise doesn&apos;t guess at your mood or read anything into your answers. It takes one number you set, and applies a few rules you can inspect right here.
        </p>

        <h2 className="display text-4xl">1. Your level sets the budget</h2>
        <p>
          The water you drag is a number from 0 to 100. It converts to minutes of real focus using a curve that&apos;s steeper at the top than the bottom: the first stretch of energy buys less concentration than the last. Under 10, the plan is rest.
        </p>
        <div className="card mt-6 p-5 md:p-7">
          <Curve />
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr><th className="py-2 pr-4 font-medium">Level</th>{levels.map((l) => <th key={l} className="tnum py-2 pr-4 font-medium">{l}</th>)}</tr>
              </thead>
              <tbody>
                <tr className="border-t border-line"><th className="py-2 pr-4 font-medium">Focus</th>{levels.map((l) => <td key={l} className="tnum py-2 pr-4">{formatMinutes(budgetFor(l))}</td>)}</tr>
                <tr className="border-t border-line"><th className="py-2 pr-4 font-medium">Longest block</th>{levels.map((l) => <td key={l} className="tnum py-2 pr-4">{maxBlock(l)} min</td>)}</tr>
                <tr className="border-t border-line"><th className="py-2 pr-4 font-medium">Break</th>{levels.map((l) => <td key={l} className="tnum py-2 pr-4">{breakFor(l)} min</td>)}</tr>
              </tbody>
            </table>
          </div>
        </div>

        <h2 className="display text-4xl">2. Every task has three sizes</h2>
        <p>
          A task isn&apos;t one thing you either do or don&apos;t. Each block comes as a <strong>Dip</strong>, a <strong>Wade</strong> or a <strong>Dive</strong>, written for the kind of work it is. The planner picks the size from the block length your level supports. You can slide between them mid-session.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {DEPTHS.map((d) => (
            <div key={d} className="card p-5">
              <div className="flex items-center gap-2 text-accent">
                <DepthGlyph depth={d} size={22} />
                <h3 className="text-lg font-semibold text-ink">{DEPTH_META[d].name}</h3>
              </div>
              <p className="eyebrow mt-3">Writing, about {DEPTH_META[d].minutes} min</p>
              <p className="mt-2 text-[0.95rem] leading-relaxed !text-muted">{depthCopy("write", d).do}</p>
            </div>
          ))}
        </div>

        <h2 className="display text-4xl">3. Fair shares, then a forecast</h2>
        <p>
          For each task, today&apos;s share is what&apos;s left divided by the days remaining, counting today. Tasks are ordered by due date, and your budget is spent in that order. Whatever doesn&apos;t fit moves to <em>Can wait today</em>, and nothing is quietly dropped.
        </p>
        <p>
          The forecast then replays the next 60 days, earliest deadline first. Today uses the level you set. Every day after uses a typical day: the average of your last two weeks of budgets, less ten percent for the way plans usually go. A task is <strong>On track</strong> with at least a day to spare, <strong>Tight</strong> if it finishes on the due date itself, and <strong>At risk</strong> if it lands after. When it&apos;s at risk, you get a ready-to-edit note asking for more time, with a realistic date in it.
        </p>

        <h2 className="display text-4xl">4. What it watches for</h2>
        <p>These only appear when your own log supports them.</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li><strong>Running past your limit:</strong> on 3 or more of the last 7 days you worked at least 30% over what that day&apos;s check-in allowed.</li>
          <li><strong>Sliding:</strong> this week&apos;s average level is 15 or more points below last week&apos;s.</li>
          <li><strong>Low streak:</strong> three or more days in a row at level 30 or below.</li>
          <li><strong>No lighter day:</strong> eight days in a row with 45 minutes or more of work.</li>
          <li><strong>Patterns:</strong> with ten or more check-ins, it notes which weekdays run higher and which tags travel with low days.</li>
        </ul>

        <h2 className="display text-4xl">5. What it leaves out on purpose</h2>
        <p>
          No streaks, no points, no badges and no comparison with anyone else. A missed day never lowers anything, because for a lot of students the missed days are exactly when the tool should be kindest. Time you log is yours, and rest is counted as part of the plan.
        </p>

        <h2 className="display text-4xl">Limits</h2>
        <p>
          The budget curve and thresholds are sensible defaults, not clinical measures, and Tidewise can&apos;t tell you why a day is hard. If low days keep stacking up, talk to someone: a friend, your tutor, your campus wellbeing or disability service. Everything here is your call. The plan is a suggestion, and you can always override it.
        </p>
      </article>
    </div>
  );
}
