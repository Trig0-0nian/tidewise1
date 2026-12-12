"use client";

import { motion } from "motion/react";
import type { Signal } from "@/lib/planner";

const TONE: Record<Signal["tone"], { color: string; label: string }> = {
  care: { color: "var(--warm)", label: "Worth attention" },
  note: { color: "var(--accent)", label: "Pattern" },
  good: { color: "var(--good)", label: "Good sign" },
};

export function SignalList({ items }: { items: Signal[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-3">
      {items.map((s, i) => (
        <motion.li
          key={s.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 26, delay: i * 0.06 }}
          className="card relative overflow-hidden p-5 pl-6"
        >
          <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: TONE[s.tone].color }} aria-hidden="true" />
          <p className="eyebrow" style={{ color: TONE[s.tone].color }}>
            {TONE[s.tone].label}
          </p>
          <h3 className="mt-1.5 text-lg font-semibold leading-snug">{s.title}</h3>
          <p className="mt-1.5 max-w-prose text-[0.95rem] leading-relaxed text-muted">{s.body}</p>
        </motion.li>
      ))}
    </ul>
  );
}
