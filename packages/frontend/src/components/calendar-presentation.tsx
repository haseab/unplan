"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { TodoistTask } from "../lib/todoist.js";
import type { TodoistGroupParents } from "../lib/todoist-calendar.js";

export type CalendarPresentation = {
  layout?: "full" | "daily";
  maxDays?: (now: Date) => number;
  dayCountHint?: string;
  compactCards?: boolean;
  taskList?: {
    layout: "grouped" | "continuous";
    defaultGroup?: string;
    heading?: string;
    tabLabel?: string;
    emptyTitle?: string;
    emptyDescription?: string;
    shortcuts?: ReactNode;
    select?: (tasks: TodoistTask[], parents: TodoistGroupParents, now: Date) =>
      { tasks: TodoistTask[]; groups: string[] };
  };
};

export const CalendarPresentationContext = createContext<CalendarPresentation>({});
export const useCalendarPresentation = () => useContext(CalendarPresentationContext);
