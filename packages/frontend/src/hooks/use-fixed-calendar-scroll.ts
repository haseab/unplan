"use client";

import { addDays } from "date-fns";
import * as React from "react";
import { getWeekDays } from "../lib/calendar-utils.js";
import type { useInfiniteCalendarScroll, DateNavigationDirection } from "./use-infinite-calendar-scroll.js";

type Options = Parameters<typeof useInfiniteCalendarScroll>[0];

/** Exact visible range, with vertical scrolling only. No off-screen day buffer. */
export function useFixedCalendarScroll({ dayCount, scrollRef, setViewStart, viewStart }: Options): ReturnType<typeof useInfiniteCalendarScroll> {
  const renderedDays = React.useMemo(() => getWeekDays(viewStart, dayCount), [viewStart, dayCount]);
  const calendarCanvasStyle = React.useMemo<React.CSSProperties>(() => ({ width: "100%", minWidth: 0 }), []);
  const navigateDays = React.useCallback((shift: number) => {
    setViewStart(current => addDays(current, shift));
  }, [setViewStart]);
  const getVisibleViewStart = React.useCallback((canonical: Date) => canonical, []);
  const handleHorizontalScroll = React.useCallback((event: React.UIEvent<HTMLDivElement>) => {
    if (event.currentTarget.scrollLeft) event.currentTarget.scrollLeft = 0;
  }, []);
  const animateCalendarPosition = React.useCallback((_direction: DateNavigationDirection, top: number) => {
    scrollRef.current?.scrollTo({ left: 0, top: Math.max(0, top), behavior: "smooth" });
  }, [scrollRef]);
  const animateDateNavigation = React.useCallback((_direction: DateNavigationDirection, target: HTMLElement) => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top
      + scroller.scrollTop - (scroller.clientHeight - target.offsetHeight) / 2;
    scroller.scrollTo({ left: 0, top: Math.max(0, top), behavior: "smooth" });
  }, [scrollRef]);
  return { animateCalendarPosition, animateDateNavigation, calendarCanvasStyle, getVisibleViewStart,
    handleHorizontalScroll, navigateDays, renderStart: viewStart, renderedDayCount: dayCount, renderedDays };
}
