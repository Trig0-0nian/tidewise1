"use client";

import { useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { KIND_HINT, KIND_LABEL } from "@/lib/depths";
import { addDays, formatDay, formatMinutes, relativeDue } from "@/lib/dates";
import { budgetFor, forecast, typicalCapacity } from "@/lib/planner";
import { STATUS_COLOR, STATUS_LABEL, riskText } from "@/lib/risk";
import { KINDS, type Kind, type Task } from "@/lib/types";
import { ExtensionNote } from "./ExtensionNote";
import { useStore } from "./store";
import { Icon, PageHead } from "./ui";

const spring = { type: "spring", stiffness: 300, damping: 28 } as const;
const PRESETS = [30, 60, 120, 180, 240, 360, 480, 720];

function TaskForm({ task, onDone }: { task?: Task; onDone: () => void }) {
  const { today, tasks, addTask, updateTask, notify } = useStore();
  const [title, setTitle] = useState(task?.title ?? "");
  const [course, setCourse] = useState(task?.course ?? "");
  const [kind, setKind] = useState<Kind>(task?.kind ?? "write");
  const [due, setDue] = useState(task?.dueDate ?? addDays(today, 7));
  const [minutes, setMinutes] = useState(task?.totalMinutes ?? 120);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const courses = useMemo(() => [...new Set(tasks.map((t) => t.course).filter(Boolean))], [tasks]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!title.trim()) return setErr("Give it a name so you'll recognise it later.");
    if (!due) return setErr("Pick a due date.");
    if (!Number.isFinite(minutes) || minutes < 10) return setErr("Estimate at least 10 minutes.");
    setBusy(true);
    try {
      const body = { title: title.trim(), course: course.trim(), kind, dueDate: due, totalMinutes: Math.round(minutes) };
      if (task) {
        await updateTask(task.id, body);
        notify("Updated.");
      } else {
        await addTask(body);
        notify("Added to your workload.");
      }
      onDone();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Couldn't save that.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-6 md:p-8" aria-label={task ? "Edit task" : "Add a task"} noValidate>
      <div className="grid gap-5 md:grid-cols-[1.6fr_1fr]">
        <div>
          <label htmlFor="tf-title" className="mb-2 block text-sm font-semibold">
            What&apos;s due?
          </label>
          <input id="tf-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Essay on the causes of the French Revolution" maxLength={140} autoFocus />
        </div>
        <div>
          <label htmlFor="tf-course" className="mb-2 block text-sm font-semibold">
            Course <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="tf-course" className="field" value={course} onChange={(e) => setCourse(e.target.value)} list="tf-courses" placeholder="History 101" maxLength={60} />
          <datalist id="tf-courses">
            {courses.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>

      <fieldset className="mt-6">
        <legend className="mb-2 text-sm font-semibold">What kind of work is it?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kind of work">
          {KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className="chip !h-auto flex-col !items-start !rounded-2xl px-4 py-2.5 text-left" onClick={() => setKind(k)}>
              <span className="text-[0.92rem] font-semibold text-ink">{KIND_LABEL[k]}</span>
              <span className="text-xs font-normal text-muted">{KIND_HINT[k]}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <label htmlFor="tf-due" className="mb-2 block text-sm font-semibold">
            Due date
          </label>
          <input id="tf-due" type="date" className="field" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
        <div>
          <label htmlFor="tf-min" className="mb-2 block text-sm font-semibold">
            Total effort <span className="font-normal text-muted">({formatMinutes(minutes || 0)})</span>
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Effort presets">
            {PRESETS.map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>
                {m < 60 ? `${m} min` : `${m / 60} h`}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input id="tf-min" type="number" min={10} max={6000} step={5} inputMode="numeric" className="field !w-28" value={Number.isFinite(minutes) ? minutes : ""} onChange={(e) => setMinutes(Number(e.target.value))} aria-label="Custom minutes" />
            <span className="text-sm text-muted">minutes</span>
          </div>
          <p className="mt-2 text-xs text-muted">Not sure? Aim high. Finishing early costs nothing.</p>
        </div>
      </div>

      {err && (
        <p role="alert" className="mt-5 text-sm font-medium text-risk">
          {err}
        </p>
      )}
      <div className="mt-7 flex gap-3">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : task ? "Save changes" : "Add to workload"}
        </button>
        <button className="btn" type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function LoadChart({ days, due }: { days: { day: string; capacity: number; used: number }[]; due: Map<string, string[]> }) {
  const max = Math.max(60, ...days.map((d) => Math.max(d.capacity, d.used)));
  const W = 700;
  const H = 170;
  const bw = 36;
  const gap = (W - bw * days.length) / (days.length - 1);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H + 44}`} className="w-full" role="img" aria-labelledby="load-cap">
        <title id="load-cap">Planned focus minutes per day for the next two weeks</title>
        {days.map((d, i) => {
          const x = i * (bw + gap);
          const hc = (d.capacity / max) * H;
          const hu = (d.used / max) * H;
          const tight = d.capacity > 0 && d.used >= d.capacity * 0.95;
          const marks = due.get(d.day);
          return (
            <g key={d.day}>
              <rect x={x} y={H - hc + 22} width={bw} height={hc} rx={10} fill="none" stroke="var(--line)" strokeDasharray="3 4" />
              <motion.rect
                x={x}
                width={bw}
                rx={10}
                fill={tight ? "var(--warm)" : "var(--accent)"}
                initial={{ y: H + 22, height: 0 }}
                animate={{ y: H - hu + 22, height: hu }}
                transition={{ type: "spring", stiffness: 140, damping: 18, delay: i * 0.025 }}
              />
              {marks && (
                <g>
                  <path d={`M${x + bw / 2} 3 l6 8 l-6 8 l-6 -8 z`} fill="var(--risk)" />
                  <title>{`Due: ${marks.join(", ")}`}</title>
                </g>
              )}
              <text x={x + bw / 2} y={H + 36} textAnchor="middle" fontSize="11" fill="var(--ink-2)">
                {i === 0 ? "Today" : formatDay(d.day, "weekday").slice(0, 3)}
              </text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>Planned focus per day</caption>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <th>{formatDay(d.day, "long")}</th>
              <td>{formatMinutes(d.used)} planned of {formatMinutes(d.capacity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function Workload() {
  const { ready, today, tasks, checkins, sessions, todayCheckin, updateTask, removeTask, notify, loadSample } = useStore();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [noteFor, setNoteFor] = useState<Task | null>(null);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);

  const open = tasks.filter((t) => t.status === "open");
  const done = tasks.filter((t) => t.status === "done").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const typical = useMemo(() => typicalCapacity(checkins, today), [checkins, today]);
  const doneToday = sessions.filter((s) => s.day === today).reduce((a, s) => a + s.actualMinutes, 0);
  const fc = useMemo(
    () => forecast({ tasks, today, todayBudget: todayCheckin ? budgetFor(todayCheckin.level) : null, doneToday, typical }),
    [tasks, today, todayCheckin, doneToday, typical],
  );
  const dueMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const t of open) m.set(t.dueDate, [...(m.get(t.dueDate) ?? []), t.title]);
    return m;
  }, [open]);

  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Something went wrong.");
    }
  };

  return (
    <div>
      <PageHead eyebrow="Everything that's due" title={<>Your <em>workload.</em></>}>
        {!adding && !editing && (
          <button className="btn btn-primary h-12" onClick={() => setAdding(true)}>
            <Icon name="plus" size={17} /> Add something
          </button>
        )}
      </PageHead>

      <AnimatePresence initial={false}>
        {(adding || editing) && (
          <motion.div key={editing ? `e${editing.id}` : "new"} initial={{ opacity: 0, height: 0, y: -10 }} animate={{ opacity: 1, height: "auto", y: 0 }} exit={{ opacity: 0, height: 0 }} transition={spring} className="mb-8 overflow-hidden">
            <TaskForm
              task={editing ?? undefined}
              onDone={() => {
                setAdding(false);
                setEditing(null);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {ready && open.length > 0 && (
        <section className="card mb-10 p-6 md:p-8" aria-labelledby="load-h">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="load-h" className="display text-3xl">
                The next two weeks
              </h2>
              <p className="mt-1 text-sm text-muted">
                Based on your usual days, about {formatMinutes(typical)} of focus. Dashed bars are what you&apos;d have; solid is what the work takes.
              </p>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <span className="inline-block h-2.5 w-2.5 rotate-45 bg-risk" /> due date
            </p>
          </div>
          <div className="mt-6">
            <LoadChart days={fc.days} due={dueMap} />
          </div>
        </section>
      )}

      {!ready ? (
        <div className="space-y-3">
          <div className="skeleton h-36" />
          <div className="skeleton h-36" />
        </div>
      ) : open.length === 0 ? (
        <div className="card p-10 text-center">
          <h2 className="display text-4xl">A clear desk.</h2>
          <p className="mx-auto mt-3 max-w-md text-muted">Add what&apos;s coming up and the planner will fit it into days that fit you.</p>
          <div className="mt-7 flex justify-center gap-3">
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} /> Add something
            </button>
            <button className="btn" onClick={() => void act(loadSample)}>
              Load sample semester
            </button>
          </div>
        </div>
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false} mode="popLayout">
            {open.map((t) => {
              const f = fc.byTask[t.id];
              const pct = Math.min(100, Math.round((t.doneMinutes / t.totalMinutes) * 100));
              return (
                <motion.li
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={spring}
                  className="card p-5 md:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="eyebrow">
                        {t.course ? `${t.course} · ` : ""}
                        {KIND_LABEL[t.kind]}
                      </p>
                      <h3 className="mt-1.5 text-xl font-semibold leading-snug">{t.title}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      {t.isSample && <span className="badge text-muted">Sample</span>}
                      {f && (
                        <span className="badge" style={{ color: STATUS_COLOR[f.status] }}>
                          {STATUS_LABEL[f.status]}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="h-2.5 overflow-hidden rounded-full" style={{ background: "color-mix(in oklab, var(--ink) 9%, transparent)" }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${t.title} progress`}>
                      <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                    </div>
                    <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm text-muted">
                      <span>
                        {formatMinutes(t.doneMinutes)} of {formatMinutes(t.totalMinutes)}
                      </span>
                      <span style={{ color: f && (f.status === "risk" || f.status === "overdue") ? "var(--risk)" : undefined }}>{relativeDue(t.dueDate, today)}</span>
                    </div>
                  </div>
                  <p className="mt-3 text-[0.95rem] leading-relaxed text-muted">{riskText(t, f, today)}</p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {f && (f.status === "risk" || f.status === "overdue") && (
                      <button className="btn btn-sm" onClick={() => setNoteFor(t)}>
                        Ask for more time
                      </button>
                    )}
                    <button className="btn btn-sm" onClick={() => void act(() => updateTask(t.id, { status: "done" }))}>
                      <Icon name="check" size={15} /> Mark finished
                    </button>
                    <button className="btn btn-sm btn-quiet" onClick={() => { setAdding(false); setEditing(t); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                      <Icon name="edit" size={15} /> Edit
                    </button>
                    {confirmDel === t.id ? (
                      <>
                        <button className="btn btn-sm btn-danger" onClick={() => void act(async () => { await removeTask(t.id); setConfirmDel(null); })}>
                          Delete for good
                        </button>
                        <button className="btn btn-sm btn-quiet" onClick={() => setConfirmDel(null)}>
                          Keep
                        </button>
                      </>
                    ) : (
                      <button className="btn btn-sm btn-quiet" onClick={() => setConfirmDel(t.id)} aria-label={`Delete ${t.title}`}>
                        <Icon name="trash" size={15} /> Delete
                      </button>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      {done.length > 0 && (
        <details className="mt-12">
          <summary className="cursor-pointer text-lg font-semibold">
            Finished <span className="font-normal text-muted">({done.length})</span>
          </summary>
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
            {done.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.title}</p>
                  <p className="text-sm text-muted">
                    {t.course ? `${t.course} · ` : ""}
                    {formatMinutes(t.doneMinutes)} logged
                  </p>
                </div>
                <button className="btn btn-sm" onClick={() => void act(() => updateTask(t.id, { status: "open" }))}>
                  <Icon name="undo" size={14} /> Reopen
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {noteFor && <ExtensionNote task={noteFor} fc={fc.byTask[noteFor.id]} onClose={() => setNoteFor(null)} />}
    </div>
  );
}
