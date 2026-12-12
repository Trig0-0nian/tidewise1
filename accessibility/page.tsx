import type { Metadata } from "next";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Accessibility" };

const keys: [string, string][] = [
  ["↑ ↓ or ← →", "Move the water by 5"],
  ["Page Up / Page Down", "Move the water by 20"],
  ["Home / End", "Empty / full"],
  ["← → on the depth control", "Switch between Dip, Wade and Dive"],
  ["Esc", "Close a panel, or wrap up a session"],
  ["Tab", "Moves through everything in a sensible order. A skip link jumps to the content."],
];

export default function Page() {
  return (
    <div className="pb-8">
      <PageHead eyebrow="Accessibility" title={<>Built to be <em>usable.</em></>} />
      <article className="prose-calm max-w-3xl">
        <p className="!text-lg">
          The reason this exists is that a lot of study tools assume a steady, neurotypical, fully rested student. Here&apos;s what we&apos;ve done about that, and where we still fall short.
        </p>

        <h2 className="display text-4xl">Seeing and reading</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>Three themes: Night, Paper and a true high-contrast mode with a heavy focus ring.</li>
          <li>A choice of reading fonts, including Atkinson Hyperlegible and Lexend, with wider letter and word spacing applied automatically.</li>
          <li>Text size from 90% to 160%. The whole interface scales, not just paragraphs.</li>
          <li>Colour is never the only signal. Status, risk and depth also carry words and shapes.</li>
          <li>Plans can be read aloud with your browser&apos;s voices.</li>
        </ul>

        <h2 className="display text-4xl">Moving and navigating</h2>
        <p>Everything works without a mouse. The water vessel is a real slider, announced with its value in words.</p>
        <dl className="mt-4 divide-y divide-line rounded-2xl border border-line">
          {keys.map(([k, v]) => (
            <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[14rem_1fr]">
              <dt className="font-semibold text-ink">{k}</dt>
              <dd className="text-muted">{v}</dd>
            </div>
          ))}
        </dl>
        <p>Touch targets are at least 44 pixels tall. Drags always have a button alternative.</p>

        <h2 className="display text-4xl">Screen readers</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>Landmarks, headings and labelled controls throughout. Dialogs trap focus and return it when they close.</li>
          <li>The decorative water is hidden from assistive tech. The same information comes through the slider and the text around it.</li>
          <li>Charts have a keyboard-navigable day picker and a plain table alternative.</li>
          <li>Sessions announce time remaining sparingly, every five minutes and at the last minute, so they don&apos;t talk over you.</li>
        </ul>

        <h2 className="display text-4xl">Motion, sound and attention</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>Calm mode removes animation completely, and it follows your device setting unless you say otherwise.</li>
          <li>Sound and vibration are off or optional, and nothing relies on them.</li>
          <li>You can hide the countdown. The water rises instead, with no numbers to watch.</li>
          <li>Every block begins with a first move small enough to start when starting feels impossible.</li>
          <li>No streaks, no penalties for skipped days, no flashing, no time-limited prompts.</li>
        </ul>

        <h2 className="display text-4xl">Where we fall short</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>The interface is in English only for now.</li>
          <li>Read aloud depends on the voices your browser provides, and quality varies.</li>
          <li>We haven&apos;t yet had it audited by people who use switch devices or eye tracking. If that&apos;s you, your feedback would carry real weight.</li>
        </ul>
      </article>
    </div>
  );
}
