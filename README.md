# Tidewise

A study planner that starts from how much energy you have today, then plans the work around it.

Most planners assume every day is the same size. For students who live with chronic illness, ADHD, anxiety, caring duties or just a bad week, that assumption is why plans fail and why guilt follows. Tidewise flips it. You set the day's level by dragging a body of water, and the plan reshapes in real time: shorter blocks, smaller versions of each task, honest deadline forecasts, and a ready-to-edit note for asking a tutor for more time before it's too late.

**Theme:** Student Wellbeing and Productivity, with Accessible Education built in.

## What's in it

- **Today.** Drag the water, and the day rebuilds as you move. Blocks resize, task depth changes (Dip, Wade, Dive) and low-energy days become rest days without any guilt.
- **Sessions.** The water rises as you work. Slide the depth control mid-session to make the task smaller when you're stuck. Wrap up, log, and rest with a breathing guide.
- **Workload.** Every task with progress and an earliest-deadline forecast over the next two weeks. At-risk tasks offer a drafted message asking for more time.
- **Log.** Four weeks of level and effort, weekday patterns, tags that travel with low days, and gentle flags for pushing past your limit or sliding trends.
- **Comfort.** Three themes (including true high contrast), Atkinson Hyperlegible and Lexend, text size 90–160%, calm mode, optional sound and vibration, hide-the-countdown, read aloud, data export and erase.
- **Method / Accessibility / Privacy.** Every rule and threshold, stated plainly.

No accounts: identity is an anonymous cookie. No analytics, no third-party requests, fonts are self-hosted.

## Tools

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion (spring animation), PostgreSQL with Drizzle ORM, Zod, Canvas 2D (custom water simulation), Web Audio and Vibration APIs, Web Speech API (read aloud). Fonts: Fraunces, Instrument Sans, Atkinson Hyperlegible, Lexend via Fontsource.

No AI models or external APIs are called at runtime. The planner is deterministic and every rule is documented on the Method page.

## Run it

```bash
npm install
cp .env.example .env        # DATABASE_URL for a local Postgres
npx drizzle-kit push        # creates the tables
npm run build && npm start
```

Open the app, open **Comfort**, and choose **Load sample semester** to see four weeks of history, forecasts and signals straight away.

## Layout

```
src/lib/planner.ts   budget curve, block allocation, forecast, signals
src/lib/water.ts     column-spring water simulation
src/lib/depths.ts    task copy for each kind and depth
src/components/      Today, Session, Workload, Log, Comfort, shell
src/app/api/         state, checkin, tasks, sessions, prefs, seed, export, me
src/db/schema.ts     Drizzle tables
```
