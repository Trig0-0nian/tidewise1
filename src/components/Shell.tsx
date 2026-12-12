"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ComfortPanel } from "./ComfortPanel";
import { SessionHost } from "./Session";
import { useStore } from "./store";
import { Icon, Logo } from "./ui";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/workload", label: "Workload" },
  { href: "/log", label: "Log" },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

function Header() {
  const path = usePathname();
  const { setComfortOpen, active } = useStore();
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 backdrop-blur-xl" style={{ background: "color-mix(in oklab, var(--bg) 72%, transparent)" }}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Tidewise, home">
          <Logo />
          <span className="display text-[1.55rem] leading-none">Tidewise</span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => {
            const on = isActive(path, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? "page" : undefined}
                className="relative rounded-full px-4 py-2 text-[0.95rem] font-medium"
                style={{ color: on ? "var(--ink)" : "var(--ink-2)" }}
              >
                {on && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-full"
                    style={{ background: "color-mix(in oklab, var(--ink) 10%, transparent)" }}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">{n.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          {active && (
            <span className="badge hidden text-accent sm:inline-flex" role="status">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Session running
            </span>
          )}
          <button className="btn btn-sm" onClick={() => setComfortOpen(true)} aria-haspopup="dialog">
            <Icon name="sliders" size={16} />
            Comfort
          </button>
        </div>
      </div>
    </header>
  );
}

function MobileNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Primary"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line/70 px-3 pt-2 backdrop-blur-xl md:hidden"
      style={{ background: "color-mix(in oklab, var(--bg) 86%, transparent)" }}
    >
      <ul className="mx-auto flex max-w-md justify-around">
        {NAV.map((n) => {
          const on = isActive(path, n.href);
          return (
            <li key={n.href} className="flex-1">
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className="relative flex h-12 items-center justify-center rounded-full text-sm font-semibold"
                style={{ color: on ? "var(--ink)" : "var(--ink-2)" }}
              >
                {on && (
                  <motion.span
                    layoutId="mobile-pill"
                    className="absolute inset-x-2 inset-y-1 rounded-full"
                    style={{ background: "color-mix(in oklab, var(--accent) 22%, transparent)" }}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">{n.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Footer() {
  const { setComfortOpen } = useStore();
  const link = "rounded-sm text-muted transition-colors hover:text-ink";
  return (
    <footer className="mt-24 border-t border-line/70 pb-28 md:pb-0" style={{ background: "color-mix(in oklab, var(--bg-2) 70%, transparent)" }}>
      <div className="mx-auto max-w-6xl px-5 py-14 md:px-8">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <Logo />
              <span className="display text-2xl leading-none">Tidewise</span>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              A study planner that starts from how much you have today, and plans the work around it.
            </p>
          </div>
          <nav aria-label="Product">
            <h2 className="eyebrow">Product</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link className={link} href="/">Today</Link></li>
              <li><Link className={link} href="/workload">Workload</Link></li>
              <li><Link className={link} href="/log">Log</Link></li>
              <li><button className={link} onClick={() => setComfortOpen(true)}>Comfort settings</button></li>
            </ul>
          </nav>
          <nav aria-label="About">
            <h2 className="eyebrow">About</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link className={link} href="/method">Method</Link></li>
              <li><Link className={link} href="/accessibility">Accessibility</Link></li>
              <li><Link className={link} href="/privacy">Privacy</Link></li>
            </ul>
          </nav>
          <nav aria-label="Support">
            <h2 className="eyebrow">If you need support</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a className={`${link} inline-flex items-center gap-1.5`} href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
                  Find a helpline <Icon name="ext" size={13} />
                </a>
              </li>
              <li className="max-w-[16rem] leading-relaxed text-muted">
                Your campus wellbeing or disability service can also arrange extensions and adjustments.
              </li>
            </ul>
          </nav>
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-line/70 pt-6 text-xs text-muted md:flex-row md:items-center md:justify-between">
          <p>© 2026 Tidewise. All rights reserved.</p>
          <p className="max-w-xl leading-relaxed md:text-right">
            Tidewise is a planning aid. It isn&apos;t a medical, diagnostic or counselling service.
          </p>
        </div>
      </div>
    </footer>
  );
}

function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 md:bottom-8" role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="card pointer-events-auto max-w-md px-5 py-3 text-sm font-medium"
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-accent focus:px-5 focus:py-3 focus:font-semibold focus:text-accent-ink"
      >
        Skip to content
      </a>
      <div className="ambient" aria-hidden="true" />
      <Header />
      <main id="main" tabIndex={-1} className="mx-auto min-h-[70vh] max-w-6xl px-5 outline-none md:px-8">
        {children}
      </main>
      <Footer />
      <MobileNav />
      <ComfortPanel />
      <SessionHost />
      <Toasts />
    </>
  );
}
