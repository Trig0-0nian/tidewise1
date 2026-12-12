import type { Depth, Kind } from "./types";

export const DEPTH_META: Record<Depth, { name: string; blurb: string; minutes: number; tail: number }> = {
  shallow: { name: "Dip", blurb: "Smallest honest version", minutes: 10, tail: 8 },
  steady: { name: "Wade", blurb: "A solid piece", minutes: 25, tail: 15 },
  deep: { name: "Dive", blurb: "Full, uninterrupted work", minutes: 45, tail: 30 },
};

export const KIND_LABEL: Record<Kind, string> = {
  read: "Reading",
  write: "Writing",
  solve: "Problem set",
  memorize: "Memorising",
  prepare: "Prep",
  other: "Other",
};

export const KIND_HINT: Record<Kind, string> = {
  read: "Chapters, papers, case studies",
  write: "Essays, reports, lab write-ups",
  solve: "Maths, code, worked problems",
  memorize: "Flashcards, vocab, revision",
  prepare: "Talks, exams, practicals",
  other: "Anything else",
};

interface DepthCopy {
  do: string;
  done: string;
}

const COPY: Record<Kind, Record<Depth, DepthCopy>> = {
  read: {
    shallow: {
      do: "Skim only the headings and the first line under each. Write down three words you'd want explained.",
      done: "You know the shape of it and what to ask.",
    },
    steady: {
      do: "Read one section properly. When you finish, say what it argued in a single sentence, aloud or on paper.",
      done: "One section read, one sentence captured.",
    },
    deep: {
      do: "Read the main stretch with a pen. Mark the claims, the evidence, and one thing you'd push back on. Close by writing five lines from memory.",
      done: "A marked-up reading and a five-line summary.",
    },
  },
  write: {
    shallow: {
      do: "Write three rough sentences toward the next paragraph. They're allowed to be bad.",
      done: "The page isn't empty any more.",
    },
    steady: {
      do: "Draft one paragraph or one section from your outline. No editing until the time is up.",
      done: "One rough section on the page.",
    },
    deep: {
      do: "Draft a full section start to finish, around 300 to 500 words. Where you'd need to look something up, write [??] and keep going.",
      done: "A complete rough section, gaps marked.",
    },
  },
  solve: {
    shallow: {
      do: "Pick the easiest problem you haven't done and write out only its setup: the givens, the formula, the first line.",
      done: "One problem started properly.",
    },
    steady: {
      do: "Work two problems all the way through. If one resists for five minutes, write what you tried and move on.",
      done: "Two problems worked, stuck points noted.",
    },
    deep: {
      do: "Work a set under exam conditions, no notes. Then check and mark which step went wrong in each miss.",
      done: "A marked set with the errors named.",
    },
  },
  memorize: {
    shallow: {
      do: "Review only what you've already made. Nothing new. Cover the answer, say it, check it.",
      done: "Yesterday's work refreshed.",
    },
    steady: {
      do: "Make or review about fifteen cards. Say each answer aloud before you flip it.",
      done: "Fifteen cards through.",
    },
    deep: {
      do: "Take one whole topic. Close the notes and write everything you remember, then fill the gaps in a different colour.",
      done: "A recall sheet with the gaps visible.",
    },
  },
  prepare: {
    shallow: {
      do: "List the five things this has to cover, in any order.",
      done: "The scope is on paper.",
    },
    steady: {
      do: "Build the skeleton: headings, slides or sections, with one line under each.",
      done: "An outline you could hand to someone.",
    },
    deep: {
      do: "Build and run one complete pass. Say it aloud and note where you stumble.",
      done: "One full run-through and a list of weak spots.",
    },
  },
  other: {
    shallow: {
      do: "Do the smallest visible piece of it. When the time's up, decide whether to keep going.",
      done: "Something moved.",
    },
    steady: {
      do: "Choose one part and finish it completely.",
      done: "One part, finished.",
    },
    deep: {
      do: "Work through it in one sitting. Before you stop, write down exactly where you'll pick it up.",
      done: "Real progress and a note for next time.",
    },
  },
};

export function depthCopy(kind: Kind, depth: Depth): DepthCopy {
  return COPY[kind][depth];
}

/** The two-minute move that gets you past the blank page. */
export function firstMove(kind: Kind, title: string): string {
  const t = title.length > 48 ? `${title.slice(0, 46).trimEnd()}…` : title;
  switch (kind) {
    case "read":
      return `Open the reading for “${t}” and scroll to the end once without reading a word.`;
    case "write":
      return `Open the document for “${t}”. Type the title and one sentence you'd be embarrassed to show anyone.`;
    case "solve":
      return `Open “${t}” and copy out the first problem, just the question.`;
    case "memorize":
      return `Get your “${t}” cards or notes in front of you and turn to the first one.`;
    case "prepare":
      return `Take a blank page, write “${t}” at the top, and put the date it's due under it.`;
    default:
      return `Get everything for “${t}” onto your desk or screen. That's the whole first step.`;
  }
}
