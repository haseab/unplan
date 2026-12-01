"use client";

import * as React from "react";
import { startOfDay } from "date-fns";
import { calendarViewportReady, observeCalendarViewport } from "../lib/calendar-viewport.js";

/** Open at the present, but leave navigation alone while the calendar is visible. */
export function useCalendarOpening({ scrollRef, pixelsPerMinute, setViewStart }: {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  pixelsPerMinute: number;
  setViewStart: React.Dispatch<React.SetStateAction<Date>>;
}) {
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
        // Let saved zoom and the visible grid finish layout before centering.
        frame = window.requestAnimationFrame(() => {
          frame = window.requestAnimationFrame(goToToday);
        });
      }
    });
    return () => { stop(); window.cancelAnimationFrame(frame); };
  }, [goToToday, scrollRef]);
  return goToToday;
}
