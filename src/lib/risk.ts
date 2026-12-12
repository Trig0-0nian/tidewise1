import { formatDay, formatMinutes, relativeDue } from "./dates";
import { remaining, type TaskForecast } from "./planner";
import type { Task } from "./types";

export function riskText(task: Task, fc: TaskForecast | undefined, today: string): string {
  const left = formatMinutes(remaining(task));
  if (!fc) return `${left} left. ${relativeDue(task.dueDate, today)}.`;
  switch (fc.status) {
    case "overdue":
      return `Past due with ${left} left. At your usual pace it's ${fc.finishDay ? `done by ${formatDay(fc.finishDay)}` : "a long way off"}.`;
    case "risk": {
      if (!fc.finishDay) return `${left} left. At this pace it won't land in the next two months.`;
      const d = fc.lateDays;
      return `${left} left. At this pace it lands ${d} ${d === 1 ? "day" : "days"} late, around ${formatDay(fc.finishDay)}.`;
    }
    case "tight":
      return `${left} left. It fits, with no room to spare.`;
    default:
      return `${left} left. ${fc.slackDays > 0 ? `You have ${fc.slackDays} ${fc.slackDays === 1 ? "day" : "days"} of slack.` : "On track."}`;
  }
}

export const STATUS_LABEL = {
  clear: "On track",
  tight: "Tight",
  risk: "At risk",
  overdue: "Overdue",
} as const;

export const STATUS_COLOR = {
  clear: "var(--good)",
  tight: "var(--warm)",
  risk: "var(--risk)",
  overdue: "var(--risk)",
} as const;
