import { addDays, parseISO } from "date-fns";
import type { CalendarEvent } from "./calendar-types.js";

export type EventLocation = Pick<CalendarEvent, "calendarId" | "id" | "start">;
type ViewLocation = { viewStart: Date; scrollTop: number };
type Location = EventLocation | ViewLocation;

export function selectionHistoryDirection(event: KeyboardEvent) {
  if (!event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      event.isComposing || event.defaultPrevented) return null;
  if (event.key === "[" || event.code === "BracketLeft") return "back";
  if (event.key === "]" || event.code === "BracketRight") return "forward";
  return null;
}

// Keep only coordinates. The normal calendar loader supplies fresh event data.
export class EventSelectionHistory {
  private entries: Location[] = [];
  private index = -1;

  private push(location: Location) {
    this.entries.splice(this.index + 1);
    this.entries.push(location);
    if (this.entries.length > 100) this.entries.shift();
    this.index = this.entries.length - 1;
  }

  select({ calendarId, id, start }: EventLocation) {
    const current = this.entries[this.index];
    if (current && "id" in current && current.calendarId === calendarId && current.id === id) {
      current.start = start;
      return;
    }
    // A selection on the returned view replaces its temporary scroll position.
    if (current && "viewStart" in current) this.index--;
    this.push({ calendarId, id, start });
  }

  travel(direction: "back" | "forward", view: ViewLocation, dayCount: number, selected: boolean) {
    const current = this.entries[this.index];
    if (!current) return null;
    // Today and date jumps can leave the old selection in the offscreen buffer.
    // Save the departure view once, without recording every day scrolled past.
    if (direction === "back" && "id" in current) {
      const start = parseISO(current.start);
      if (!selected || start < view.viewStart || start >= addDays(view.viewStart, dayCount)) {
        this.push(view);
      }
    }
    const next = this.index + (direction === "back" ? -1 : 1);
    if (!this.entries[next]) return null;
    this.index = next;
    return this.entries[next];
  }
}
