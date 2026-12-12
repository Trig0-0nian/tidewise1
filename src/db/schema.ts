import { boolean, index, integer, jsonb, pgTable, serial, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Prefs } from "@/lib/types";

export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  prefs: jsonb("prefs").$type<Partial<Prefs>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const checkins = pgTable(
  "checkins",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    level: integer("level").notNull(),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("checkins_user_day_idx").on(t.userId, t.day)],
);

export const tasks = pgTable(
  "tasks",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    course: text("course").notNull().default(""),
    kind: text("kind").notNull().default("other"),
    dueDate: text("due_date").notNull(),
    totalMinutes: integer("total_minutes").notNull(),
    doneMinutes: integer("done_minutes").notNull().default(0),
    status: text("status").notNull().default("open"),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [index("tasks_user_idx").on(t.userId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: integer("task_id").references(() => tasks.id, { onDelete: "set null" }),
    day: text("day").notNull(),
    depth: text("depth").notNull(),
    plannedMinutes: integer("planned_minutes").notNull(),
    actualMinutes: integer("actual_minutes").notNull(),
    levelAtStart: integer("level_at_start").notNull(),
    shrinks: integer("shrinks").notNull().default(0),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_day_idx").on(t.userId, t.day)],
);
