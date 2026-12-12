import type { Metadata } from "next";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return (
    <div className="pb-8">
      <PageHead eyebrow="Privacy" title={<>Your data is <em>yours.</em></>} />
      <article className="prose-calm max-w-3xl">
        <p className="!text-lg">
          Check-ins about your energy and mood are personal. So Tidewise collects as little as it can and keeps none of it tied to who you are.
        </p>

        <h2 className="display text-4xl">What&apos;s stored</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>An anonymous random ID in a cookie called <code>tw_id</code>. It&apos;s not linked to a name, an email or anything else about you.</li>
          <li>Your check-ins (level, optional tags and the date), your tasks, your logged sessions and your comfort settings.</li>
          <li>A copy of your settings and any running session in your browser&apos;s local storage, so the app opens the way you left it.</li>
        </ul>

        <h2 className="display text-4xl">What&apos;s not</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>No accounts, no emails, no phone numbers, no location.</li>
          <li>No analytics, advertising or tracking scripts, and no third-party requests. Fonts are served from the same place as the app.</li>
          <li>Nothing is shared with, or sold to, anyone.</li>
        </ul>

        <h2 className="display text-4xl">Your controls</h2>
        <p>
          In <strong>Comfort</strong> you can download everything as a JSON file, or erase it all with one confirmation. Erasing deletes your tasks, check-ins, sessions and settings from the server, not just from view.
        </p>
        <p>
          Because there are no accounts, there&apos;s also no recovery. If you clear this site&apos;s cookies you&apos;ll start fresh, so download your data first if you want to keep it.
        </p>

        <h2 className="display text-4xl">A small request</h2>
        <p>
          Task names are free text. Please don&apos;t put anything in them you wouldn&apos;t want on a shared screen, such as a diagnosis or someone else&apos;s name.
        </p>
      </article>
    </div>
  );
}
