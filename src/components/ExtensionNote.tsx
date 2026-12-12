"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { addDays, formatDay } from "@/lib/dates";
import type { TaskForecast } from "@/lib/planner";
import type { Task } from "@/lib/types";
import { useStore } from "./store";
import { Icon } from "./ui";

function draft(task: Task, fc: TaskForecast | undefined, mention: boolean): string {
  const due = formatDay(task.dueDate, "long");
  const projected = fc?.finishDay ? formatDay(addDays(fc.finishDay, 1), "long") : null;
  const what = task.course ? `${task.title} for ${task.course}` : task.title;
  const lines = [
    `Subject: Request for a short extension: ${task.title}`,
    "",
    "Hello,",
    "",
    `I'm writing about ${what}, due ${due}. I've fallen behind the pace I planned, and working steadily I expect to finish ${projected ? `by ${projected}` : "within the next few days"}. Would it be possible to extend the deadline to then?`,
  ];
  if (mention) {
    lines.push("", "I've been managing limited energy over the past few weeks, which has slowed my work more than I expected. I'm happy to share more detail or provide documentation if that would help.");
  }
  lines.push("", "Thank you for considering it.", "", "Best,", "[Your name]");
  return lines.join("\n");
}

export function ExtensionNote({ task, fc, onClose }: { task: Task; fc?: TaskForecast; onClose: () => void }) {
  const { notify } = useStore();
  const [mention, setMention] = useState(true);
  const generated = useMemo(() => draft(task, fc, mention), [task, fc, mention]);
  const [text, setText] = useState(generated);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setText(generated), [generated]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("textarea")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const f = [...ref.current.querySelectorAll<HTMLElement>("button, textarea, input")];
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      notify("Copied. Paste it into an email and add your name.");
    } catch {
      notify("Couldn't copy automatically. Select the text and copy it.");
    }
  };

  return (
    <div className="fixed inset-0 z-[66] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ext-title"
        className="relative w-full max-w-xl rounded-t-[2rem] border border-line bg-bg p-6 sm:rounded-[2rem] md:p-8"
        initial={{ y: 60, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ext-title" className="display text-3xl">
              Ask for more time
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Asking early is much easier than asking late. This is a starting point. Change anything you like.
            </p>
          </div>
          <button className="btn btn-sm" onClick={onClose} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>
        <label htmlFor="ext-text" className="sr-only">
          Message
        </label>
        <textarea id="ext-text" value={text} onChange={(e) => setText(e.target.value)} rows={13} className="field mt-5 resize-y font-mono text-[0.85rem] leading-relaxed" />
        <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={mention} onChange={(e) => setMention(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
          Mention that I&apos;ve been managing limited energy
        </label>
        <div className="mt-6 flex gap-3">
          <button className="btn btn-primary" onClick={copy}>
            Copy message
          </button>
          <button className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
}
