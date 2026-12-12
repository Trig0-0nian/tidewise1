"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DEPTH_META, KIND_LABEL, depthCopy } from "@/lib/depths";
import { formatDay, formatMinutes, greeting } from "@/lib/dates";
import { drop, press } from "@/lib/feedback";
import { buildPlan, budgetFor, forecast, insights, latestPerDay, levelWord, signals, typicalCapacity } from "@/lib/planner";
import { STATUS_COLOR, STATUS_LABEL, riskText } from "@/lib/risk";
import { TAGS, type Block, type Task } from "@/lib/types";
import { WaterSim } from "@/lib/water";
import { ExtensionNote } from "./ExtensionNote";
import { SignalList } from "./Signals";
import { useStore } from "./store";
import { DepthGlyph, Icon, SpringNum } from "./ui";
import { Vessel } from "./Water";

const spring = { type: "spring", stiffness: 300, damping: 28 } as const;

function DayBar({ done, blocks, budget }: { done: number; blocks: Block[]; budget: number }) {
  const total = Math.max(budget, done + blocks.reduce((a, b) => a + b.minutes, 0), 1);
  return (
    <div
      className="flex h-3 w-full gap-[3px] overflow-hidden rounded-full"
      role="img"
      aria-label={`${formatMinutes(done)} done, ${formatMinutes(blocks.reduce((a, b) => a + b.minutes, 0))} planned, out of ${formatMinutes(budget)}`}
    >
      {done > 0 && (
        <motion.div layout className="h-full rounded-full bg-accent" initial={false} animate={{ width: `${(done / total) * 100}%` }} transition={spring} />
      )}
      {blocks.map((b) => (
        <motion.div
          key={b.id}
          layout
          className="h-full rounded-full"
          style={{ background: "color-mix(in oklab, var(--accent) 38%, transparent)" }}
          initial={{ width: 0 }}
          animate={{ width: `${(b.minutes / total) * 100}%` }}
          exit={{ width: 0 }}
          transition={spring}
        />
      ))}
      <div className="h-full flex-1 rounded-full" style={{ background: "color-mix(in oklab, var(--ink) 8%, transparent)" }} />
    </div>
  );
}

function BlockCard({
  block,
  task,
  index,
  onStart,
  optional,
}: {
  block: Block;
  task: Task;
  index: number;
  onStart: (b: Block, smaller?: boolean) => void;
  optional?: boolean;
}) {
  const copy = depthCopy(task.kind, block.depth);
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.18 } }}
      transition={{ ...spring, delay: Math.min(index, 5) * 0.045 }}
      whileHover={{ y: -2 }}
      className="card group relative p-5 md:p-6"
      style={optional ? { borderStyle: "dashed", background: "transparent", boxShadow: "none" } : undefined}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">
            {task.course ? `${task.course} · ` : ""}
            {KIND_LABEL[task.kind]}
            {block.parts > 1 ? ` · part ${block.part} of ${block.parts}` : ""}
          </p>
          <h3 className="mt-1.5 text-xl font-semibold leading-snug">{task.title}</h3>
        </div>
        <span className="badge shrink-0 text-accent">
          <DepthGlyph depth={block.depth} size={16} />
          {DEPTH_META[block.depth].name} · {block.minutes} min
        </span>
      </div>
      <p className="mt-3 max-w-prose text-[0.97rem] leading-relaxed text-muted">{copy.do}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <motion.button whileTap={{ scale: 0.94 }} className="btn btn-primary" onClick={() => onStart(block)}>
          <Icon name="play" size={15} />
          Start {block.minutes} min
        </motion.button>
        {block.depth !== "shallow" && (
          <button className="btn btn-quiet btn-sm" onClick={() => onStart(block, true)}>
            Just a dip instead
          </button>
        )}
      </div>
    </motion.li>
  );
}

function speak(text: string, onEnd: () => void) {
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.96;
  u.onend = onEnd;
  u.onerror = onEnd;
  synth.speak(u);
}

export function Today() {
  const { ready, loadError, today, tasks, checkins, sessions, todayCheckin, saveCheckin, startSession, loadSample, notify } = useStore();
  const [sim] = useState(() => {
    const s = new WaterSim();
    s.snap(0.04);
    return s;
  });
  const [draft, setDraft] = useState(50);
  const [tags, setTags] = useState<string[]>([]);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [noteFor, setNoteFor] = useState<Task | null>(null);
  const init = useRef(false);

  const isSet = todayCheckin !== null;

  useEffect(() => {
    if (!ready || init.current) return;
    init.current = true;
    if (todayCheckin) {
      setDraft(todayCheckin.level);
      setTags(todayCheckin.tags);
    } else {
      const prior = [...latestPerDay(checkins).values()].sort((a, b) => b.day.localeCompare(a.day))[0];
      setDraft(prior ? prior.level : 50);
    }
  }, [ready, todayCheckin, checkins]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const plan = useMemo(() => buildPlan({ tasks, level: draft, today, sessions }), [tasks, draft, today, sessions]);
  const typical = useMemo(() => typicalCapacity(checkins, today), [checkins, today]);
  const fc = useMemo(
    () => forecast({ tasks, today, todayBudget: isSet || touched ? budgetFor(draft) : null, doneToday: plan.doneToday, typical }),
    [tasks, today, isSet, touched, draft, plan.doneToday, typical],
  );
  const sigs = useMemo(() => [...signals(checkins, sessions, today), ...insights(checkins, today).slice(0, 1)], [checkins, sessions, today]);
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const openTasks = tasks.filter((t) => t.status === "open");
  const risky = openTasks.filter((t) => fc.byTask[t.id] && (fc.byTask[t.id].status === "risk" || fc.byTask[t.id].status === "overdue")).slice(0, 2);

  const commit = useCallback(
    async (level: number, nextTags: string[]) => {
      if (!isSet) return;
      if (todayCheckin && todayCheckin.level === level && todayCheckin.tags.join() === nextTags.join()) return;
      try {
        await saveCheckin(level, nextTags);
      } catch (e) {
        notify(e instanceof Error ? e.message : "Couldn't save that check-in.");
      }
    },
    [isSet, todayCheckin, saveCheckin, notify],
  );

  const setMyDay = async () => {
    setSaving(true);
    try {
      await saveCheckin(draft, tags);
      drop();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Couldn't save that check-in.");
    } finally {
      setSaving(false);
    }
  };

  const timer = useRef<number | null>(null);
  const pending = useRef<(() => void) | null>(null);
  const schedule = (level: number, nextTags: string[]) => {
    if (timer.current) window.clearTimeout(timer.current);
    pending.current = () => void commit(level, nextTags);
    timer.current = window.setTimeout(() => {
      pending.current?.();
      pending.current = null;
    }, 650);
  };
  // Leaving the page shouldn't lose the last adjustment.
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
      pending.current?.();
    },
    [],
  );

  const toggleTag = (id: string) => {
    press();
    const next = tags.includes(id) ? tags.filter((t) => t !== id) : [...tags, id];
    setTags(next);
    schedule(draft, next);
  };

  const begin = async (b: Block, smaller = false) => {
    if (!isSet) {
      try {
        await saveCheckin(draft, tags);
      } catch {
        /* the session is still worth starting */
      }
    }
    press();
    const depth = smaller ? "shallow" : b.depth;
    startSession({
      taskId: b.taskId,
      depth,
      plannedMin: smaller ? Math.min(10, b.minutes) : b.minutes,
      levelAtStart: draft,
      breakMin: plan.breakMin,
    });
  };

  const listen = () => {
    if (!("speechSynthesis" in window)) {
      notify("Your browser can't read aloud.");
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const parts: string[] = [];
    if (plan.rest) parts.push("Today is a rest day. Nothing here is required.");
    else {
      parts.push(`Today you have about ${formatMinutes(plan.budget)} of focus.`);
      plan.blocks.slice(0, 4).forEach((b, i) => {
        const t = byId.get(b.taskId);
        if (t) parts.push(`${i === 0 ? "First" : "Then"}, ${b.minutes} minutes on ${t.title}. ${depthCopy(t.kind, b.depth).do}`);
      });
      if (plan.blocks.length === 0) parts.push("There's nothing left that needs doing today.");
    }
    setSpeaking(true);
    speak(parts.join(" "), () => setSpeaking(false));
  };

  if (!ready) {
    return (
      <div className="grid gap-10 pb-10 pt-14 lg:grid-cols-[360px_1fr] lg:gap-16" aria-busy="true">
        <div className="skeleton h-[420px]" />
        <div className="space-y-4">
          <div className="skeleton h-20 w-3/4" />
          <div className="skeleton h-40" />
          <div className="skeleton h-40" />
        </div>
      </div>
    );
  }

  const showPlan = isSet || touched;
  const deferredTasks = plan.deferred.map((d) => ({ ...d, task: byId.get(d.taskId) })).filter((d): d is typeof d & { task: Task } => !!d.task);
  const nothingLeft = showPlan && !plan.rest && plan.blocks.length === 0 && openTasks.length > 0 && deferredTasks.length === 0;

  return (
    <div className="grid gap-10 pb-6 pt-8 lg:grid-cols-[minmax(280px,360px)_1fr] lg:gap-16 lg:pt-14">
      {/* ---------- The vessel ---------- */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Vessel
          sim={sim}
          value={draft}
          onChange={(v) => {
            setDraft(v);
            setTouched(true);
          }}
          onCommit={(v) => {
            setTouched(true);
            schedule(v, tags);
          }}
          className="h-[300px] w-full sm:h-[360px] lg:h-[500px]"
        />
        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">{isSet ? "Your level today" : "Not set yet"}</p>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={levelWord(draft)}
                className="display-i display mt-1 text-4xl"
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                transition={{ duration: 0.22 }}
              >
                {levelWord(draft)}
              </motion.p>
            </AnimatePresence>
          </div>
          <p className="tnum pb-1 text-right text-sm text-muted">
            <SpringNum value={draft} />
            <span className="opacity-70"> / 100</span>
          </p>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Drag the water, tap where it should sit, or use the arrow keys. {isSet ? "Change it any time. The plan follows." : ""}
        </p>
      </aside>

      {/* ---------- The day ---------- */}
      <section aria-live="polite" className="min-w-0">
        <p className="eyebrow">
          {greeting()} · {formatDay(today, "long")}
        </p>

        <AnimatePresence mode="wait" initial={false}>
          {!showPlan ? (
            <motion.div key="ask" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={spring}>
              <h1 className="display mt-4 text-[clamp(2.8rem,7.4vw,5.6rem)]">
                How much have <em>you</em> got today?
              </h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
                Raise the water to match your energy. An honest answer makes a better day than an optimistic one.
              </p>
            </motion.div>
          ) : (
            <motion.div key="have" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
              <h1 className="display mt-4 text-[clamp(2.6rem,6.6vw,5rem)]">
                {plan.rest ? (
                  <>
                    Today is for <em>resting.</em>
                  </>
                ) : (
                  <>
                    <SpringNum value={plan.budget} format={(n) => formatMinutes(Math.round(n / 5) * 5)} /> <em>of focus.</em>
                  </>
                )}
              </h1>
              <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted">
                {plan.rest
                  ? "Your level says stop. Nothing here is required. Rest is part of the plan, not a gap in it."
                  : plan.doneToday > 0
                    ? `${formatMinutes(plan.doneToday)} already done today. ${plan.left > 0 ? `${formatMinutes(plan.left)} left in the tank.` : "That's your budget."}`
                    : plan.blocks.length > 0
                      ? `${plan.blocks.length} ${plan.blocks.length === 1 ? "block" : "blocks"}, with ${plan.breakMin}-minute breaks between.`
                      : "Nothing is pressing today."}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* tags */}
        <div className="mt-8">
          <p className="eyebrow mb-3" id="tags-label">
            What&apos;s going on? <span className="font-normal normal-case tracking-normal opacity-70">Optional</span>
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="tags-label">
            {TAGS.map((t) => (
              <motion.button key={t.id} whileTap={{ scale: 0.93 }} className="chip" aria-pressed={tags.includes(t.id)} onClick={() => toggleTag(t.id)}>
                {t.label}
              </motion.button>
            ))}
          </div>
        </div>

        {!isSet && (
          <motion.div className="mt-8 flex flex-wrap items-center gap-4" layout>
            <motion.button whileTap={{ scale: 0.95 }} className={`btn btn-primary h-14 px-8 text-base ${touched ? "pulse" : ""}`} onClick={setMyDay} disabled={saving}>
              {saving ? "Saving…" : "Set my day"}
              <Icon name="arrow" size={18} />
            </motion.button>
            {!touched && <p className="text-sm text-muted">Move the water first. The plan appears as you go.</p>}
            {tasks.length === 0 && (
              <button className="btn btn-quiet btn-sm" onClick={() => void loadSample()}>
                No coursework yet? Try a sample semester
              </button>
            )}
          </motion.div>
        )}

        {/* plan */}
        {showPlan && (
          <div className="mt-12">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="display text-3xl">The day</h2>
              <button className="btn btn-sm" onClick={listen} aria-pressed={speaking}>
                <Icon name="volume" size={15} />
                {speaking ? "Stop reading" : "Read aloud"}
              </button>
            </div>
            {!plan.rest && (
              <div className="mt-5">
                <DayBar done={plan.doneToday} blocks={plan.blocks} budget={plan.budget} />
                <p className="mt-2 flex justify-between text-xs text-muted">
                  <span>{formatMinutes(plan.doneToday)} done</span>
                  <span>{formatMinutes(plan.budget)} budget</span>
                </p>
              </div>
            )}

            {tasks.length === 0 || openTasks.length === 0 ? (
              <div className="card mt-6 p-8">
                <h3 className="display text-3xl">Nothing on your plate yet.</h3>
                <p className="mt-3 max-w-md text-muted">
                  Add what&apos;s due and Tidewise will fit it to the day. Or look around with a month of sample history first.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/workload" className="btn btn-primary">
                    <Icon name="plus" size={16} /> Add something due
                  </Link>
                  <button className="btn" onClick={() => void loadSample()}>
                    Load sample semester
                  </button>
                </div>
              </div>
            ) : (
              <>
                {plan.rest && plan.touch && byId.get(plan.touch.taskId) && (
                  <div className="mt-6">
                    <p className="mb-3 text-sm text-muted">If you want to keep a thread alive, and only if you do:</p>
                    <ul>
                      <BlockCard block={plan.touch} task={byId.get(plan.touch.taskId) as Task} index={0} onStart={begin} optional />
                    </ul>
                  </div>
                )}

                {!plan.rest && (
                  <ol className="mt-6 space-y-3">
                    <AnimatePresence initial={false}>
                      {plan.blocks.flatMap((b, i) => {
                        const t = byId.get(b.taskId);
                        if (!t) return [];
                        const card = <BlockCard key={b.id} block={b} task={t} index={i} onStart={begin} />;
                        return i < plan.blocks.length - 1
                          ? [
                              card,
                              <motion.li
                                key={`${b.id}-break`}
                                layout="position"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex items-center gap-3 px-3 text-xs text-muted"
                                aria-label={`${plan.breakMin} minute break`}
                              >
                                <span className="h-px flex-1 bg-line" />
                                Break · {plan.breakMin} min
                                <span className="h-px flex-1 bg-line" />
                              </motion.li>,
                            ]
                          : [card];
                      })}
                    </AnimatePresence>
                  </ol>
                )}

                {nothingLeft && (
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card mt-6 p-8">
                    <h3 className="display text-3xl">That&apos;s today.</h3>
                    <p className="mt-3 max-w-md text-muted">Everything that needed doing today is done. Anything more is a bonus, not a debt.</p>
                  </motion.div>
                )}

                {!plan.rest && plan.stretch.length > 0 && (
                  <div className="mt-10">
                    <h3 className="eyebrow mb-3">If there&apos;s more in you</h3>
                    <ul className="space-y-3">
                      {plan.stretch.map((b, i) => {
                        const t = byId.get(b.taskId);
                        return t ? <BlockCard key={b.id} block={b} task={t} index={i} onStart={begin} optional /> : null;
                      })}
                    </ul>
                  </div>
                )}
              </>
            )}

            {deferredTasks.length > 0 && (
              <details className="card group mt-10 p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                  <span className="font-semibold">
                    Can wait today <span className="font-normal text-muted">({deferredTasks.length})</span>
                  </span>
                  <Icon name="chevron" size={18} className="transition-transform group-open:rotate-180" />
                </summary>
                <ul className="mt-4 divide-y divide-line">
                  {deferredTasks.map(({ task, need }) => {
                    const f = fc.byTask[task.id];
                    return (
                      <li key={task.id} className="flex items-start justify-between gap-4 py-3">
                        <div>
                          <p className="font-medium">{task.title}</p>
                          <p className="mt-0.5 text-sm text-muted">{riskText(task, f, today)}</p>
                        </div>
                        <span className="text-xs text-muted">{formatMinutes(need)} today</span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            )}

            {risky.length > 0 && (
              <div className="mt-10 space-y-3">
                <h3 className="eyebrow">Heads up</h3>
                {risky.map((t) => {
                  const f = fc.byTask[t.id];
                  return (
                    <motion.div
                      key={t.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={spring}
                      className="card p-5"
                      style={{ borderColor: "color-mix(in oklab, var(--risk) 55%, transparent)" }}
                    >
                      <div className="flex items-center gap-2" style={{ color: STATUS_COLOR[f.status] }}>
                        <Icon name="alert" size={17} />
                        <span className="text-sm font-semibold">{STATUS_LABEL[f.status]}</span>
                      </div>
                      <h4 className="mt-2 text-lg font-semibold">{t.title}</h4>
                      <p className="mt-1 text-[0.95rem] leading-relaxed text-muted">{riskText(t, f, today)}</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button className="btn btn-sm" onClick={() => setNoteFor(t)}>
                          Draft a note asking for time
                        </button>
                        <Link href="/workload" className="btn btn-sm btn-quiet">
                          Adjust workload
                        </Link>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {sigs.length > 0 && (
          <div className="mt-12">
            <h2 className="eyebrow mb-3">Lately</h2>
            <SignalList items={sigs.slice(0, 3)} />
          </div>
        )}

        {loadError && (
          <p className="mt-8 text-sm text-risk" role="alert">
            {loadError}
          </p>
        )}
      </section>

      {noteFor && <ExtensionNote task={noteFor} fc={fc.byTask[noteFor.id]} onClose={() => setNoteFor(null)} />}
    </div>
  );
}
