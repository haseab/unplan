"use client";

import { frontendStorage } from "../runtime.js";


import { useCalendarPresentation } from "../components/calendar-presentation.js";
import * as React from "react";

const DAY_COUNT_STORAGE_KEY = "unplan_visible_day_count";
export const MAX_VISIBLE_DAYS = 30;

export const normalizeDayCount = (value: number, maxDays = MAX_VISIBLE_DAYS) =>
  Math.min(Math.max(Math.round(Number.isFinite(value) ? value : 7), 1), maxDays);

export function useDayCount(now = new Date()) {
  const presentation = useCalendarPresentation();
  const daily = presentation.layout === "daily";
  const maxDays = normalizeDayCount(presentation.maxDays?.(now) ?? MAX_VISIBLE_DAYS);
  const initialDays = daily ? Math.min(2, maxDays) : Math.min(7, maxDays);
  const storageKey = daily ? "unplan_daily_visible_day_count" : DAY_COUNT_STORAGE_KEY;
  const [dayCount, setDayCountState] = React.useState(initialDays);

  React.useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const saved = Number.parseInt(
        frontendStorage.getItem(storageKey) ?? "",
        10,
      );
      setDayCountState(Number.isFinite(saved) ? normalizeDayCount(saved, maxDays) : initialDays);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [storageKey, initialDays, maxDays]);

  const setDayCount = React.useCallback((value: number) => {
    const normalized = normalizeDayCount(value, maxDays);
    frontendStorage.setItem(storageKey, normalized.toString());
    setDayCountState(normalized);
  }, [storageKey, maxDays]);

  return { dayCount: Math.min(dayCount, maxDays), setDayCount, maxDays };
}
