"use client";

import { useEffect, type ReactNode } from "react";
import { motion, useSpring, useTransform } from "motion/react";
import type { Depth } from "@/lib/types";
import { useStore } from "./store";

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />
      <path d="M3.5 17c3.2-3.6 6.2-3.6 9.2 0s6 3.6 9.2 0 4.4-2.6 5.6-1.2V16a12.5 12.5 0 0 1-24 4z" fill="var(--accent)" />
      <path d="M5 12.5c3-3 5.6-3 8.4 0s5.6 3 8.4 0 3.6-2 4.6-1" fill="none" stroke="var(--accent)" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

type IconName =
  | "plus"
  | "x"
  | "check"
  | "play"
  | "pause"
  | "trash"
  | "edit"
  | "sliders"
  | "arrow"
  | "ext"
  | "volume"
  | "download"
  | "undo"
  | "chevron"
  | "feather"
  | "alert";

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const paths: Record<IconName, ReactNode> = {
    plus: <path d="M12 5v14M5 12h14" {...p} />,
    x: <path d="M6 6l12 12M18 6L6 18" {...p} />,
    check: <path d="M5 12.5l4.5 4.5L19 7.5" {...p} />,
    play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />,
    pause: <path d="M9 6v12M15 6v12" {...p} strokeWidth={2.6} />,
    trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" {...p} />,
    edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" {...p} />,
    sliders: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 5v4M7 15v4" {...p} />,
    arrow: <path d="M5 12h14M13 6l6 6-6 6" {...p} />,
    ext: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" {...p} />,
    volume: <path d="M4 10v4h4l5 4V6l-5 4zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11" {...p} />,
    download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" {...p} />,
    undo: <path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12" {...p} />,
    chevron: <path d="M6 9l6 6 6-6" {...p} />,
    feather: <path d="M20 4c-8 0-13 5-13 12v4M20 4c0 8-5 13-12 13M9 15h6" {...p} />,
    alert: <path d="M12 8v5M12 17h.01M10.3 4.2L2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z" {...p} />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className} focusable="false">
      {paths[name]}
    </svg>
  );
}

/** Three stacked waves; the amplitude tells you the depth at a glance. */
export function DepthGlyph({ depth, size = 22 }: { depth: Depth; size?: number }) {
  const amp = depth === "shallow" ? 1.2 : depth === "steady" ? 2.6 : 4.2;
  const w = (y: number, o: number) => (
    <path
      key={y}
      d={`M2 ${y} q 3 -${amp} 5 0 t 5 0 t 5 0 t 5 0`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      opacity={o}
    />
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {w(8, 0.45)}
      {w(13, 0.75)}
      {w(18, 1)}
    </svg>
  );
}

export function SpringNum({
  value,
  format = (n) => String(Math.round(n)),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const { reduced } = useStore();
  const spring = useSpring(value, { stiffness: 150, damping: 19, mass: 0.9 });
  const text = useTransform(spring, (v) => format(v));
  useEffect(() => {
    if (reduced) spring.jump(value);
    else spring.set(value);
  }, [value, reduced, spring]);
  return <motion.span className={className}>{text}</motion.span>;
}

export function Switch({
  checked,
  onChange,
  label,
  hint,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
  id: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <label htmlFor={id} className="block font-medium">
          {label}
        </label>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="relative h-8 w-14 shrink-0 rounded-full border border-line transition-colors"
        style={{ background: checked ? "var(--accent)" : "transparent" }}
      >
        <motion.span
          className="absolute left-1 top-1 block h-6 w-6 rounded-full"
          style={{ background: checked ? "var(--accent-ink)" : "var(--ink-2)" }}
          animate={{ x: checked ? 24 : 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 30 }}
        />
      </button>
    </div>
  );
}

export function PageHead({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6 pb-8 pt-10 md:pt-16">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display mt-3 text-[clamp(2.6rem,7vw,5.2rem)]">{title}</h1>
      </div>
      {children}
    </header>
  );
}
