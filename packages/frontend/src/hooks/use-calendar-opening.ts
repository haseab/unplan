"use client";

import * as React from "react";
import { startOfDay } from "date-fns";
import { calendarViewportReady, observeCalendarViewport } from "../lib/calendar-viewport.js";

/** Open at the present, but leave navigation alone while the calendar is visible. */
export function useCalendarOpening({ scrollRef, pixelsPerMinute, setViewStart, setNow }: {
  setNow: (now: Date) => void;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  pixelsPerMinute: number;
  setViewStart: React.Dispatch<React.SetStateAction<Date>>;
}) {
  React.useLayoutEffect(() => {
    const refreshClock = () => setNow(new Date());
    const onVisibilityChange = () => {
      if (!document.hidden) refreshClock();
    };
    // Retained panels reconnect their effects with the previous clock value.
    refreshClock();
    const timer = window.setInterval(refreshClock, 60_000);
    window.addEventListener("focus", refreshClock);
    window.addEventListener("pageshow", refreshClock);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshClock);
      window.removeEventListener("pageshow", refreshClock);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [setNow]);

  const scale = React.useRef(pixelsPerMinute);
  React.useLayoutEffect(() => {
    scale.current = pixelsPerMinute;
  }, [pixelsPerMinute]);
  const goToToday = React.useCallback(() => {
    const now = new Date();
    setViewStart(startOfDay(now));
    const scroller = scrollRef.current;
    if (scroller && calendarViewportReady(scroller)) {
      const minute = now.getHours() * 60 + now.getMinutes();
      scroller.scrollTop = Math.max(0, minute * scale.current - scroller.clientHeight / 2);
    }
  }, [scrollRef, setViewStart]);

  React.useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    let visible = false;
    let frame = 0;
    const stop = observeCalendarViewport(scroller, () => {
      const ready = calendarViewportReady(scroller);
      const opening = ready && !visible;
      visible = ready;
      if (!ready) window.cancelAnimationFrame(frame);
      if (opening) {
        // A parked panel can also reopen without reconnecting effects.
        setNow(new Date());
        // Let saved zoom and the visible grid finish layout before centering.
        frame = window.requestAnimationFrame(() => {
          frame = window.requestAnimationFrame(goToToday);
        });
      }
    });
    return () => { stop(); window.cancelAnimationFrame(frame); };
  }, [goToToday, scrollRef, setNow]);
  return goToToday;
}
