"use client";
import { taskTriageRestoration, type TaskTriageRestore } from "../lib/task-triage-lifecycle.js";
import { useFixedCalendarScroll } from "../hooks/use-fixed-calendar-scroll.js";
import { CalendarPresentationContext, useCalendarPresentation, type CalendarPresentation } from "./calendar-presentation.js";
import { useEventCalendarDefaults } from "../hooks/use-event-calendar-defaults.js";
import { PriorityCalendarTriage } from "./priority-calendar-triage.js";
import { priorityCalendarTriageTasks } from "../lib/priority-calendar-triage.js";
import { openPriorityTaskCapture } from "../lib/priority-task-ai.js";
import type { CalendarTaskTriage } from "../lib/calendar-task-triage.js";
import { panelCoordinates } from "../runtime.js";
import { EventSelectionHistory, selectionHistoryDirection, type EventLocation } from "../lib/event-selection-history.js";
import { useCalendarOpening } from "../hooks/use-calendar-opening.js";
import { calendarViewportReady } from "../lib/calendar-viewport.js";
import { eventCaptureAttributes, frontendHost } from "../runtime.js";

import { addScopedKeyListener, frontendDocument, frontendStorage, removeScopedKeyListener } from "../runtime.js";


import { DEFAULT_TASK_CALENDAR_STORAGE_KEY } from "../lib/task-calendar-preferences.js";
import { AppInformationLinks } from "./app-information-links.js";
import { GoogleConnectButton } from "./google-connect-button.js";
import { useRouter } from "../navigation.js";
import { useKeyboardSelection } from "../hooks/use-keyboard-selection.js";


import { useJoinNextCall } from "../hooks/use-join-next-call.js";
import { useEventHistoryShortcuts } from "../hooks/use-event-history-shortcuts.js";

import { applyGoogleEventSaveResult } from "../lib/google-event-transfer.js";
import { createCalendarToTaskTransfer, calendarToTaskOutcome } from "../lib/calendar-to-task-transfer.js";
import { pendingOperations } from "../lib/pending-actions.js";

import { isFollowUpCreationShortcut } from "../lib/follow-up-keyboard.js";
import { scheduleFollowUp } from "../lib/follow-up-calendar.js";
import { isTaskRefreshSettingsTask } from "../lib/task-refresh-settings.js";
import { isFollowUpTask } from "../lib/todoist-follow-ups.js";
import { FollowUpManager } from "./follow-up-manager.js";
import { useTriageLink } from "../hooks/use-triage-link.js";
import { useFollowUps } from "../hooks/use-follow-ups.js";
import { FollowUpSetupDialog, FollowUpReviewDialog } from "./follow-up-dialogs.js";
import { type FollowUp } from "../lib/follow-ups.js";
import {
  addDays,
  differenceInCalendarDays,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfDay,
} from "date-fns";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clipboard,
  Cloud,
  CloudOff,
  Command,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  LoaderCircle,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";
import { noteIdentity } from "../lib/event-description-identity.js";
import { notesGeneration, reconcileServerNotes } from "../lib/event-description-drafts.js";
import { flushSync } from "react-dom";
import { transformKeyboardEventSelection } from "../lib/keyboard-event-transform.js";
import { toast } from "sonner";
import { BulkConfirmationDialog } from "./bulk-confirmation-dialog.js";
import { CalendarEventContent } from "./calendar-event-content.js";
import {
  ConnectedAccountsMenu,
} from "./connected-accounts-menu.js";
import { DayCountPicker } from "./day-count-picker.js";
import { DateCommandField } from "./date-command-field.js";
import {
  EventCreationSidebar,
  type EventCreationDraft,
  type EventTitleFocusMode,
} from "./event-creation-sidebar.js";
import { EventSearchDialog } from "./event-search-dialog.js";
import { GuestNotificationDialog } from "./guest-notification-dialog.js";
import { NewTimeEntryDialog } from "./new-time-entry-dialog.js";
import { MiniMonthCalendar } from "./mini-month-calendar.js";
import { RecurringDeleteDialog } from "./recurring-delete-dialog.js";
import { RightSidebar, type RightSidebarTab } from "./right-sidebar.js";
import { SettingsDialog } from "./settings-dialog.js";
import {
  TaskTriageDialog,
  type TaskTriageMode,
} from "./task-triage-dialog.js";
import { TodoistBucketPickerDialog } from "./todoist-bucket-picker-dialog.js";
import { VisibleEventFinder } from "./visible-event-finder.js";
import {
  type CalendarTaskDropProjection,
  TODOIST_DRAG_TYPE,
  TODOIST_MULTI_DRAG_TYPE,
  TodoistSidebar,
} from "./todoist-sidebar.js";
import {
  TASK_DELETE_CONFIRMATION_THRESHOLD,
  useBulkConfirmation,
} from "../hooks/use-bulk-confirmation.js";
import { normalizeDayCount, useDayCount } from "../hooks/use-day-count.js";
import { useGuestNotificationConfirmation } from "../hooks/use-guest-notification-confirmation.js";
import { useGoogleCalendarRefresh } from "../hooks/use-google-calendar-refresh.js";
import { useKeyboardRepeat } from "../hooks/use-keyboard-repeat.js";
import { useTodoistTaskCreation } from "../hooks/use-todoist-task-creation.js";
import { useTaskRefreshSync } from "../hooks/use-task-refresh-sync.js";
import { useRecentEventHistory } from "../hooks/use-recent-event-history.js";
import { useRecentEventTitles } from "../hooks/use-recent-event-titles.js";
import {
  type DateNavigationDirection,
  useInfiniteCalendarScroll,
} from "../hooks/use-infinite-calendar-scroll.js";
import { useRecurringDeleteConfirmation } from "../hooks/use-recurring-delete-confirmation.js";
import { useCalendarTimeScale } from "../hooks/use-calendar-time-scale.js";
import { useCalendarSidebarFocus } from "../hooks/use-calendar-sidebar-focus.js";
import { useCalendarActivityTitle } from "../hooks/use-calendar-activity-title.js";
import { useToastSettings } from "../hooks/use-toast-settings.js";
import { useTodoist } from "../hooks/use-todoist.js";
import { useTodoistCustomGroups } from "../hooks/use-todoist-group-preferences.js";
import { useTodoistTaskExtraction } from "../hooks/use-todoist-task-extraction.js";
import {
  supersedePendingResourceUpdates,
  clearActionToastResourceHold,
  getActionToastServerSyncSnapshot,
  getActionToastSyncProtectedResourceIds,
  getActionToastSyncSnapshot,
  hasActiveActionToast,
  hasActiveResourceCreation,
  hasPendingActionToast,
  queueActionToast,
  setActionToastResourceHold,
  subscribeActionToastSync,
  triggerToastSubmit,
  triggerToastUndo,
} from "../lib/action-toast.js";
import {
  CALENDAR_POSITION_STORAGE_KEY,
  createCalendarPositionHistory,
  pushCalendarPosition,
  redoCalendarPosition,
  serializeCalendarPosition,
  undoCalendarPosition,
  type CalendarPosition,
  type CalendarPositionHistory,
} from "../lib/calendar-position-history.js";
import type {
  CalendarEvent,
  CalendarEventAttendeeResponseStatus,
  CalendarEventRsvpStatus,
  CalendarSource,
  GoogleSendUpdates,
} from "../lib/calendar-types.js";
import { recentEventPreviewDurationMinutes } from "../lib/recent-event-titles.js";
import {
  adjacentEventCreationDates,
  currentEventCreationDates,
  eventCreationShortcutMode,
  type EventCreationShortcutMode,
  eventCreationDates,
  eventCreationAnchorRange,
  eventCreationPoint,
  eventCreationRange,
  hasEventCreationDuration,
  isEventCreationAnchor,
  type EventCreationRange,
  type EventCreationSession,
} from "../lib/event-creation.js";
import {
  getCalendarAccent,
  getCalendarEventPalette,
  getEventPalette,
} from "../lib/event-color.js";
import { calendarEventInlinePosition } from "../lib/calendar-event-position.js";
import { isEventDragActivated } from "../lib/event-drag.js";
import { sendUpdatesForEvent } from "../lib/event-guest-notifications.js";
import { layoutTimedEventSegments } from "../lib/event-layout.js";
import {
  addMarqueeSelection,
  visibleEventIdsIntersectingRectangle,
  type MarqueeHitRegion,
} from "../lib/marquee-selection.js";
import { runMutationBatch } from "../lib/event-mutation-batch.js";
import {
  eventVisualDensity,
  type EventVisualDensity,
} from "../lib/event-visual-density.js";
import {
  buildEventDeletionPlan,
  type RecurringDeleteScope,
} from "../lib/recurring-delete.js";
import { mergeSearchSnapshots, selectSearchMatches } from "../lib/search-bulk-edit.js";
import { IncompleteEventSearchError, searchGoogleEvents } from "../lib/event-search-client.js";
import {
  type EventSearchTimeRange,
  mergeCalendarSearchResults,
  providerEventSearchQuery,
  searchLoadedEvents,
} from "../lib/event-search.js";
import {
  isEventUnaccepted,
  updateSelfParticipantResponse,
} from "../lib/event-participants.js";
import { useTodoistGroupPreferences } from "../hooks/use-todoist-group-preferences.js";
import { useTaskTriagePhase } from "../hooks/use-task-triage-phase.js";
import { useTaskReviewSession } from "../hooks/use-task-review-session.js";
import { priorityReviewTasks, priorityTaskContentRefreshedNow, priorityTaskContentWithReviewAt } from "../lib/priority-task-review.js";
import { orderTaskTriageTasks, isNormalTaskTriageTask, taskTriageKeepContent, taskTriageShortcutMode } from "../lib/task-triage.js";
import {
  crossSurfaceMoveShortcut,
  eventIdsForKeyboardAction,
  eventGapFillShortcut,
  eventMoveShortcut,
  eventResizeShortcut,
  findClosestEventKey,
  findEventAfterRemovalKey,
  findEventClosestToTime,
  findRenderedEventClosestToPresent,
  findEventNavigationBacktrackKey,
  findDirectionalEventKey,
  isEventCalendarPickerShortcut,
  isEventColorPickerShortcut,
  isEventMoveAtOrigin,
  isEventMoveToPresentShortcut,
  eventStackShortcut,
  isEventTitleFocusShortcut,
  isHorizontalEventNavigationCandidate,
  isLeftSidebarToggleShortcut,
  isPastEventDuplicateShortcut,
  isSettingsShortcut,
  KEYBOARD_RESIZE_TOAST_DEBOUNCE_MS,
  restartKeyboardMoveIdleTimer,
  resolveCalendarFocusTargetKey,
  resolveEventNavigationAnchorKey,
  shouldConsumeEventNavigationKey,
  type EventNavigationDirection,
  type EventNavigationRect,
  type EventNavigationTransition,
} from "../lib/event-keyboard-navigation.js";
import {
  calendarGridLineDensity,
} from "../lib/calendar-time-scale.js";
import {
  MINUTES_IN_DAY,
  advanceKeyboardResizeTransform,
  calendarScrollTopForMinute,
  clamp,
  eventGeometry,
  eventSegmentGeometries,
  eventSegmentKey,
  eventTimesMatch,
  fillEventGap,
  formatEventTime,
  formatTimeRange,
  getWeekDays,
  latestQuarterHour,
  moveEvent,
  nextAvailableEventStart,
  retimePastEventToLatestQuarterHour,
  resolveKeyboardResizeEdge,
  resizeEvent,
  snapMinutes,
  startOfCalendarWeek,
  weekLabel,
} from "../lib/calendar-utils.js";
import { intersectsCalendarViewport } from "../lib/visible-event-search.js";
import { demoCalendars, makeDemoEvents } from "../lib/demo-data.js";
import {
  createGoogleCompatibleEventId,
  createGoogleEvent,
  deleteGoogleEvent,
  respondToGoogleEvent,
  updateGoogleEvent,
} from "../lib/google-event-client.js";
import { updateGoogleCalendarSelection } from "../lib/google-calendar-list-client.js";
import {
  connectGoogleAccount,
  loadGoogleAccounts,
  readGoogleAccounts,
  removeGoogleAccount,
  type GoogleConnectedAccount,
} from "../lib/google-browser-auth.js";
import {
  browserGoogleStatus,
  loadBrowserGoogleCalendars,
  loadBrowserGoogleEvents,
  mergeGoogleEventsAfterPartialSync,
  mergeGoogleEventsForRange,
  reconcileImportedGoogleCalendars,
  reconcileImportedGoogleVisibility,
  reconcileImportedGoogleEvents,
} from "../lib/google-calendar-client.js";
import {
  includeCalendarEventLoadRange,
  planCalendarEventLoad,
  type CalendarEventLoadCoverage,
  type CalendarEventLoadRange,
} from "../lib/calendar-event-load-range.js";
import { createGoogleMeet } from "../lib/google-conference-client.js";
import { isEventPast } from "../lib/event-time.js";
import {
  calendarEventViews,
  preservePendingCalendarEventUpdates,
  reconcileOptimisticCalendarEvents,
  reconcileRefreshedEventSelection,
} from "../lib/optimistic-calendar-events.js";
import {
  applyTodoistTaskOrder,
  todoistTaskDropTargetAtPointer,
  type TodoistTask,
} from "../lib/todoist.js";
import { isLocalTask } from "../lib/local-tasks.js";
import { CalendarTaskFolderDialog } from "./calendar-task-folder-dialog.js";
import { createTaskFolder, TASK_FOLDERS_CHANGED } from "../lib/task-folder-creation.js";
import { TODOIST_CUSTOM_GROUPS_STORAGE_KEY } from "../lib/todoist-folder-backup.js";
import {
  calendarEventDurationMinutes,
  calendarEventDetailsFromTodoistContent,
  partitionCalendarEventsForTodoist,
  todoistCalendarDropSegments,
  todoistContentFromTaskTitle,
  todoistContentWithCalendar,
  todoistContentWithDuration,
  todoistContentWithGroup,
  todoistContentWithGroupChange,
  todoistContentWithTitle,
  todoistEventRenderedHeight,
  todoistKeyboardTaskMoveChanges,
  todoistTaskInputFromCalendarEvent,
  todoistTaskDisplayTitle,
  todoistGroupDisplayName,
  TODOIST_ROOT_GROUP,
} from "../lib/todoist-calendar.js";
import { isExtractedTodoistTask, findTechnicalitiesCalendar } from "../lib/task-extraction.js";

type GoogleStatus = {
  accounts: GoogleConnectedAccount[];
  configured: boolean;
  connected: boolean;
};

type DragSession = {
  clickedElement: HTMLElement;
  clickedEventId: string;
  copiesCreated: boolean;
  duplicateOnDrag: boolean;
  hasDragged: boolean;
  ids: string[];
  items: DragOverlayItem[];
  originals: CalendarEvent[];
  previousSelection: Set<string>;
  startX: number;
  startY: number;
  dayWidth: number;
  dayDelta: number;
  minuteDelta: number;
  maxDayDelta: number;
  minDayDelta: number;
};

type PendingEventClick = {
  startX: number;
  startY: number;
};

const eventNavigationRectForElement = (
  element: HTMLElement,
): EventNavigationRect => {
  const rect = element.getBoundingClientRect();
  return {
    allDay: element.classList.contains("all-day-event"),
    bottom: rect.bottom,
    dayIndex: Number(element.dataset.eventDayIndex),
    endMinute: Number(element.dataset.eventEndMinute),
    eventKey: element.dataset.eventKey ?? "",
    left: rect.left,
    right: rect.right,
    startMinute: Number(element.dataset.eventStartMinute),
    top: rect.top,
  };
};

const renderedCalendarEventElements = () => [
  ...frontendDocument.querySelectorAll<HTMLElement>(
    ".calendar-event[data-event-key], .all-day-event[data-event-key]",
  ),
].filter((element) => element.getClientRects().length > 0);

const clearDocumentTextSelection = () => {
  const selection = window.getSelection();
  if (selection?.rangeCount) selection.removeAllRanges();
};

type ResizeSession = {
  edge: "start" | "end";
  minuteDelta: number;
  original: CalendarEvent;
  startY: number;
};

type EventSelectionSession = {
  eventId: string;
  startX: number;
  startY: number;
};

type DragOverlayItem = {
  event: CalendarEvent;
  height: number;
  isAllDay: boolean;
  left: number;
  top: number;
  visualDensity: EventVisualDensity;
  width: number;
};

type ActiveEventDrag = {
  overTaskSidebar: boolean;
  dayDelta: number;
  items: DragOverlayItem[];
  minuteDelta: number;
  offsetX: number;
  offsetY: number;
};

type PendingEventCreation = {
  action: ReturnType<typeof queueActionToast> | null;
  coalesceKey: string;
  eventIds: Set<string>;
};
type EventSearchCacheEntry = {
  controller: AbortController;
  events: CalendarEvent[] | null;
  expiresAt: number;
  promise: Promise<CalendarEvent[]>;
};

type GoogleEventLoadRequest = {
  key: string;
  mode: "merge" | "replace";
  range: CalendarEventLoadRange;
};

type GoogleEventLoadTarget = {
  forceReplaceRevision: number | null;
  key: string;
  range: CalendarEventLoadRange;
  revision: number;
};

const CALENDAR_KEYBOARD_TRANSFORM_HOLD_SCOPE = "calendar-keyboard-transform";

type Marquee = { x1: number; y1: number; x2: number; y2: number };

type ActiveMarquee = Marquee & {
  baseSelection: Set<string>;
  selection: Set<string>;
};

type ActiveEventCreation = EventCreationSession & {
  hasMoved: boolean;
  range: EventCreationRange;
  startX: number;
  startY: number;
};

type TodoistCalendarDropPoint = {
  dayIndex: number;
  startMinute: number;
};

const hours = Array.from({ length: 24 }, (_, index) => index);

const EVENT_CREATION_DRAG_THRESHOLD = 5;
const CROSS_SERVICE_DRAG_THRESHOLD = 12;
const TODOIST_KEYBOARD_MOVE_TOAST_DEBOUNCE_MS = 350;
const KEYBOARD_MOVE_REPEAT_DELAY_MS = 180;
const KEYBOARD_MOVE_REPEAT_INTERVAL_MS = 50;
const EVENT_NAVIGATION_REPEAT_DELAY_MS = 160;
const EVENT_NAVIGATION_REPEAT_INTERVAL_MS = 70;
const EVENT_NAVIGATION_VERTICAL_REPEAT_INTERVAL_MS = 60;
const EVENT_SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const EVENT_INLINE_START_INSET_PX = 3;
const EVENT_INLINE_END_INSET_PX = 12;
const eventInlinePosition = (
  renderedDayCount: number,
  dayIndex: number,
  layoutLeft = 0,
  layoutWidth = 1,
) => calendarEventInlinePosition({
  dayCount: renderedDayCount,
  dayIndex,
  endInset: EVENT_INLINE_END_INSET_PX,
  layoutLeft,
  layoutWidth,
  startInset: EVENT_INLINE_START_INSET_PX,
});
const calendarEventKey = (calendarId: string, eventId: string) =>
  `${calendarId}:${eventId}`;

const eventChangeCoalesceKey = (eventIds: Iterable<string>) =>
  `event-change:${[...eventIds].sort().join("|")}`;

const eventCreationCoalesceKey = (eventIds: Iterable<string>) =>
  `event-create:${[...eventIds].sort().join("|")}`;

const navigationDirection = (
  target: Date,
  current: Date,
): DateNavigationDirection => target.getTime() === current.getTime()
  ? "none"
  : target.getTime() > current.getTime() ? "forward" : "backward";

const isEditableTarget = (target: EventTarget | null) => {
  const element = target as HTMLElement | null;
  return Boolean(
    element?.closest("input, textarea, select, [contenteditable='true'], .calendar-picker"),
  );
};

const restoreEventSnapshots = (
  current: CalendarEvent[],
  originals: CalendarEvent[],
) => {
  const originalById = new Map(originals.map((event) => [event.id, event]));
  return current.map((event) => {
    const original = originalById.get(event.id);
    return original ? { ...original, ...(event.provider === "google" ? { description: event.description } : {}) } : event;
  });
};

const restoreDeletedEvents = (
  current: CalendarEvent[],
  deleted: Array<{ event: CalendarEvent; index: number }>,
) => {
  const next = [...current];
  deleted
    .slice()
    .sort((first, second) => first.index - second.index)
    .forEach(({ event, index }) => {
      if (next.some((candidate) => candidate.id === event.id)) return;
      next.splice(Math.min(index, next.length), 0, event);
    });
  return next;
};

function ProductMark() {
  return <span className="product-mark" aria-hidden="true" />;
}

type CalendarAppProps = { demo?: boolean; taskTriage?: CalendarTaskTriage; presentation?: CalendarPresentation };
const fullCalendar: CalendarPresentation = {};

export function CalendarApp({ presentation = fullCalendar, ...props }: CalendarAppProps = {}) {
  return (
    <CalendarPresentationContext.Provider value={presentation}>
      <CalendarView key={presentation.layout ?? "full"} {...props} />
    </CalendarPresentationContext.Provider>
  );
}

function CalendarView({ demo = false, taskTriage }: CalendarAppProps) {
  const { layout, taskList } = useCalendarPresentation();
  const daily = layout === "daily";
  const calendarViewStart = daily ? startOfDay : startOfCalendarWeek;
  const router = useRouter();
  const [activeSelectionSurface, setActiveSelectionSurface] = React.useState<
    "calendar" | "sidebar"
  >("calendar");
  const activateSelectionSurfaceFromTarget = React.useCallback((target: EventTarget | null) => {
    if (!(target instanceof Element)) return;
    if (target.closest(".calendar-picker")) {
      setActiveSelectionSurface("sidebar");
    } else if (target.closest(".calendar-workspace, .event-sidebar-panel")) {
      setActiveSelectionSurface("calendar");
    } else if (target.closest(".right-sidebar")) {
      setActiveSelectionSurface("sidebar");
    }
  }, []);
  const [weekStart, setWeekStart] = React.useState(() =>
    calendarViewStart(new Date()),
  );
  const [calendars, setCalendars] = React.useState<CalendarSource[]>(demoCalendars);
  const [events, setEvents] = React.useState<CalendarEvent[]>(() => makeDemoEvents());
  React.useEffect(() => {
    const synced = (event: Event) => {
      const detail = (event as CustomEvent<{ key: string; description: string }>).detail;
      setEvents(current => current.map(item => noteIdentity(item)?.key === detail.key ? { ...item, description: detail.description } : item));
    };
    window.addEventListener("unplan-notes-synced", synced);
    return () => window.removeEventListener("unplan-notes-synced", synced);
  }, []);
  const {
    entries: recentEventTitles,
    recordUse: recordRecentEventTitleUse,
    resetRanking: resetRecentEventTitleRanking,
    rememberEvent: rememberRecentEventTitle,
    rememberEvents: rememberRecentEventTitles,
  } = useRecentEventTitles(events);
  const [showFollowUpManager, setShowFollowUpManager] = React.useState(false);
  const [followUpSource, setFollowUpSource] = React.useState<CalendarEvent | null>(null);
  const [showFollowUpReview, setShowFollowUpReview] = React.useState(false);
  const triageAfterFollowUps = React.useRef(false);
  const [eventDetailsPreview, setEventDetailsPreview] = React.useState<CalendarEvent | null>(null);
  const [visibleCalendars, setVisibleCalendars] = React.useState<Set<string>>(
    () => new Set(demoCalendars.map((calendar) => calendar.id)),
  );
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [pendingCreationEventIds, setPendingCreationEventIds] =
    React.useState<Set<string>>(new Set());
  const [google, setGoogle] = React.useState<GoogleStatus>({
    accounts: [],
    configured: Boolean((frontendHost().serverManagedAuth ? "server-managed" : frontendHost().googleClientId)?.trim()),
    connected: false,
  });
  const [syncing, setSyncing] = React.useState(false);
  const actionToastSync = React.useSyncExternalStore(
    subscribeActionToastSync,
    getActionToastSyncSnapshot,
    getActionToastServerSyncSnapshot,
  );
  const unsyncedEventIds = React.useMemo(
    () => new Set(actionToastSync.pendingResourceIds),
    [actionToastSync.pendingResourceIds],
  );
  const syncPausedEventIds = React.useMemo(
    () => new Set(actionToastSync.pausedResourceIds),
    [actionToastSync.pausedResourceIds],
  );
  const [sidebarOpen, setSidebarOpen] = React.useState(!daily);
  React.useEffect(() => {
    const selector = frontendHost().rootSelector;
    const root = selector ? document.querySelector(selector) : null;
    if (!root) return;
    let wasNarrow = false;
    const fit = () => {
      const width = root.getBoundingClientRect().width;
      const narrow = width > 0 && width < 900;
      if (narrow && !wasNarrow) setSidebarOpen(false);
      wasNarrow = narrow;
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit); observer.observe(root);
    return () => observer.disconnect();
  }, []);
  const [showEventSearch, setShowEventSearch] = React.useState(false);
  const [showVisibleEventFinder, setShowVisibleEventFinder] = React.useState(false);
  const visibleEventFinderInputRef = React.useRef<HTMLInputElement>(null);
  const [visibleEventFindMatchKeys, setVisibleEventFindMatchKeys] =
    React.useState<ReadonlySet<string>>(() => new Set());
  const [pendingTodoistFocusTaskId, setPendingTodoistFocusTaskId] =
    React.useState<string | null>(null);
  const [selectedTodoistTaskIds, setSelectedTodoistTaskIds] =
    React.useState<ReadonlySet<string>>(() => new Set());
  const [showShortcuts, setShowShortcuts] = React.useState(false);
  const [showSettings, setShowSettings] = React.useState(false);
  const [showDateCommandDialog, setShowDateCommandDialog] = React.useState(false);
  const [showNewTimeEntry, setShowNewTimeEntry] = React.useState(false);
  const [folderSelection, setFolderSelection] = React.useState<CalendarEvent[] | null>(null);
  const [showTaskTriage, setShowTaskTriage] = React.useState(false);
  const [taskTriageMode, setTaskTriageMode] = React.useState<TaskTriageMode>("extracted");
  const [returningTriageTask, setReturningTriageTask] = React.useState<{
    direction: "left" | "right" | "up";
    id: string;
  } | null>(null);
  const [rightSidebarTab, setRightSidebarTab] = React.useState<RightSidebarTab>("todos");
  const [eventDetailsFocused, setEventDetailsFocused] = React.useState(false);
  const [openSelectedEventCalendarPicker, setOpenSelectedEventCalendarPicker] = React.useState(false);
  const [selectedEventColorPickerFocusRequested, setSelectedEventColorPickerFocusRequested] =
    React.useState(false);
  const [selectedEventTitleFocusMode, setSelectedEventTitleFocusMode] =
    React.useState<EventTitleFocusMode>(null);
  const closeSelectedEventCalendarPicker = React.useCallback(() => {
    setOpenSelectedEventCalendarPicker(false);
  }, []);
  const consumeSelectedEventTitleAutoFocus = React.useCallback(() => {
    setSelectedEventTitleFocusMode(null);
  }, []);
  const consumeSelectedEventColorPickerAutoFocus = React.useCallback(() => {
    setSelectedEventColorPickerFocusRequested(false);
  }, []);
  const [todoistCustomGroups, setTodoistCustomGroups] = useTodoistCustomGroups();
  const [draggedTodoistTasks, setDraggedTodoistTasks] = React.useState<TodoistTask[]>([]);
  const [todoistCalendarDropPoint, setTodoistCalendarDropPoint] = React.useState<TodoistCalendarDropPoint | null>(null);
  const [calendarTaskDropProjection, setCalendarTaskDropProjection] = React.useState<CalendarTaskDropProjection | null>(null);
  const [activeEventDrag, setActiveEventDrag] = React.useState<ActiveEventDrag | null>(null);
  const [marquee, setMarquee] = React.useState<Marquee | null>(null);
  const [creationRange, setCreationRange] = React.useState<EventCreationRange | null>(null);
  const [creationCalendarId, setCreationCalendarId] = React.useState<string | null>(null);
  const [creationPreviewTitle, setCreationPreviewTitle] = React.useState("");
  const [creationDraft, setCreationDraft] = React.useState<EventCreationDraft | null>(null);
  const dismissCreationDraft = React.useCallback(() => {
    setCreationDraft(null);
    setCreationRange(null);
    setCreationCalendarId(null);
    setCreationPreviewTitle("");
  }, []);
  const [preferredTaskCalendarId, setPreferredTaskCalendarId] = React.useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : frontendStorage.getItem(DEFAULT_TASK_CALENDAR_STORAGE_KEY),
  );
  const [now, setNow] = React.useState(() => new Date());
  const { duration: toastDuration } = useToastSettings();
  const {
    bucketProjectIds: todoistBucketProjectIds,
    bucketSelectionRequest: todoistBucketSelectionRequest,
    cancelBucketSelection: cancelTodoistBucketSelection,
    chooseBucketProject: chooseTodoistBucketProject,
    commitStagedTask: commitStagedTodoistTask,
    completeTask: completeTodoistTask,
    connected: todoistConnected,
    deleteTask: deleteTodoistTask,
    disconnect: disconnectTodoist,
    error: todoistError,
    insertLocalTaskAt: insertLocalTodoistTaskAt,
    loading: todoistLoading,
    preferredProjectId: todoistProjectId,
    preferredSectionId: todoistSectionId,
    persistTaskOrder: persistTodoistTaskOrder,
    projects: todoistProjects,
    refresh: refreshTodoist,
    removeLocalTasks: removeLocalTodoistTasks,
    replaceLocalTask: replaceLocalTodoistTask,
    reorderLocalTasks: reorderLocalTodoistTasks,
    reorderTasks: reorderTodoistTasks,
    saveToken: saveTodoistToken,
    sections: todoistSections,
    setDestination: setTodoistDestination,
    stageTasks: stageTodoistTasks,
    tasks: todoistTasks,
    token: todoistToken,
    updateTask: updateTodoistTask,
  } = useTodoist({ syncProtectedTaskIds: selectedTodoistTaskIds });
  const followUps = useFollowUps(todoistToken);
  const operations = React.useSyncExternalStore(
    pendingOperations.subscribe,
    pendingOperations.getSnapshot,
    pendingOperations.getServerSnapshot,
  );
  const refreshing = syncing || todoistLoading
    || operations.some(operation => operation.phase === "running" || operation.phase === "waiting");
  const {
    completeTask: completeExtractedTask,
    destinationProject: taskExtractionDestination,
    extractionProject,
    refresh: refreshExtractedTasks,
    optimisticallyRemoveTask: optimisticallyRemoveExtractedTask,
    resolveTask: resolveExtractedTask,
    restoreTask: restoreExtractedTask,
    tasks: extractedTasks,
  } = useTodoistTaskExtraction({
    preferredProjectId: todoistProjectId,
    projects: todoistProjects,
    token: todoistToken,
  });
  const {
    cancelBulkAction,
    confirmBulkAction,
    confirmPendingBulkAction,
    request: bulkConfirmation,
  } = useBulkConfirmation();
  const {
    cancelGuestNotification,
    chooseGuestNotifications,
    chooseSendUpdates,
    request: guestNotification,
  } = useGuestNotificationConfirmation();
  const {
    cancelRecurringDelete,
    chooseRecurringDeleteScope,
    chooseRecurringScope,
    request: recurringDelete,
  } = useRecurringDeleteConfirmation();
  const { dayCount, setDayCount, maxDays } = useDayCount(now);

  const gridRef = React.useRef<HTMLDivElement>(null);
  const dateCommandInputRef = React.useRef<HTMLInputElement>(null);
  const dateCommandDialogInputRef = React.useRef<HTMLInputElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const eventsRef = React.useRef(events);
  const selectedRef = React.useRef(selected);
  const createEventRef = React.useRef<((
    title: string,
    calendarId: string,
    draft: EventCreationDraft,
    options?: { focusTitle?: boolean; scrollIntoView?: boolean },
  ) => void) | null>(null);
  const pendingEventMutationOriginsRef = React.useRef(new Map<string, CalendarEvent>());
  const pendingEventCreationsRef = React.useRef(new Map<string, PendingEventCreation>());
  const keyboardMoveSessionRef = React.useRef<{
    action: ReturnType<typeof queueActionToast> | null;
    dayDelta: number;
    resizeActiveEdge: "end" | "start" | null;
    endMinuteDelta: number;
    initializing: boolean;
    minuteDelta: number;
    originals: CalendarEvent[];
    pendingCreationIds: Set<string>;
    selectionKey: string;
    sendUpdates: GoogleSendUpdates | null;
    startMinuteDelta: number;
    submitImmediately: boolean;
    targetStart: Date | null;
    stackSelection: boolean;
    idleTimer: ReturnType<typeof setTimeout> | null;
  } | null>(null);
  const prepareKeyboardMoveForRemovalRef = React.useRef<(() => void) | null>(null);
  const submitKeyboardMoveRef = React.useRef<(() => boolean) | null>(null);
  const keyboardResizeEdgeRef = React.useRef<{
    activeEdge: "end" | "start";
    selectionKey: string;
  } | null>(null);
  const keyboardTaskGroupMoveSessionRef = React.useRef<{
    action: ReturnType<typeof queueActionToast> | null;
    latestTask: TodoistTask;
    originalTask: TodoistTask;
    originalComparableTaskOrder: string[];
    originalTaskOrder: string[];
    restoreFolderStates: Array<() => void>;
    taskId: string;
    toastTimer: ReturnType<typeof setTimeout> | null;
  } | null>(null);
  const pendingKeyboardScheduledEventRef = React.useRef<{
    eventId: string;
    eventKey: string;
  } | null>(null);
  const pendingRenderedEventFocusRef = React.useRef<{
    eventId: string;
    eventKey: string;
  } | null>(null);
  const pendingRenderedEventScrollRef = React.useRef<{
    edge: "end" | "start" | null;
    eventId: string;
    eventKey: string;
  } | null>(null);
  const pendingTodoistCalendarEventsRef = React.useRef(new Map<string, CalendarEvent>());
  const pendingTodoistCalendarRemovalIdsRef = React.useRef(new Set<string>());
  const visibleRef = React.useRef(visibleCalendars);
  const dragRef = React.useRef<DragSession | null>(null);
  const pendingEventClickRef = React.useRef<PendingEventClick | null>(null);
  const todoDropActiveRef = React.useRef(false);
  const eventSelectionRef = React.useRef<EventSelectionSession | null>(null);
  const todoDropGroupRef = React.useRef<HTMLElement | null>(null);
  const calendarTaskDropProjectionRef = React.useRef<CalendarTaskDropProjection | null>(null);
  const resizeRef = React.useRef<ResizeSession | null>(null);
  const marqueeRef = React.useRef<ActiveMarquee | null>(null);
  const creationRef = React.useRef<ActiveEventCreation | null>(null);
  const clipboardRef = React.useRef<CalendarEvent[]>([]);
  const { navigateSelection: navigateListSelection, navigationActive, finishOperation } = useKeyboardSelection();
  const selectionAnchorRef = React.useRef<string | null>(null);
  const deactivatedEventFocusRef = React.useRef<{
    eventId: string;
    eventKey: string;
  } | null>(null);
  const eventNavigationHistoryRef = React.useRef<EventNavigationTransition[]>([]);
  const pendingSidebarFocusRef = React.useRef(false);
  const eventSearchCacheRef = React.useRef<Map<string, EventSearchCacheEntry>>(
    new Map(),
  );
  const googleEventsLoadControllerRef = React.useRef<AbortController | null>(null);
  const googleEventsLoadVersionRef = React.useRef(0);
  const lastSuccessfulCalendarSyncRef = React.useRef(0);
  const googleEventsCoverageRef = React.useRef<CalendarEventLoadCoverage | null>(null);
  const googleEventsDesiredRangeRef = React.useRef<GoogleEventLoadTarget | null>(null);
  const googleEventsRangeWorkerRef = React.useRef<Promise<void> | null>(null);
  const loadGoogleEventsRef = React.useRef<(
    request: GoogleEventLoadRequest,
  ) => Promise<boolean>>(async () => false);
  const pendingEventNavigationRef = React.useRef<{
    calendarId: string;
    direction: DateNavigationDirection;
    eventId: string;
  } | null>(null);
  const pendingPresentNavigationRef = React.useRef<{
    direction: DateNavigationDirection;
  } | null>(null);
  const calendarSelectionVersionRef = React.useRef(new Map<string, number>());
  const {
    adjustTimeScaleWithKeyboard,
    beginTimeScaleDrag,
    endTimeScaleDrag,
    isDraggingTimeScale,
    maxTimeScale,
    minTimeScale,
    moveTimeScaleDrag,
    pixelsPerMinute,
  } = useCalendarTimeScale({ gridRef, scrollRef });
  const gridHeight = MINUTES_IN_DAY * pixelsPerMinute;
  const gridLineDensity = calendarGridLineDensity(pixelsPerMinute);
  const visibleGridHours = hours.filter(
    (hour) => hour % gridLineDensity.hourInterval === 0,
  );
  const positionHistoryRef = React.useRef<CalendarPositionHistory>(
    createCalendarPositionHistory({
      dayCount,
      scrollTop: 7.5 * 60,
      viewStart: weekStart.toISOString(),
    }),
  );
  const applyingPositionHistoryRef = React.useRef(false);
  const positionScrollTimerRef = React.useRef<number | null>(null);
  const positionAnimationTimerRef = React.useRef<number | null>(null);
  const lastObservedScrollTopRef = React.useRef(7.5 * 60);
  const currentCalendarPositionRef = React.useRef({ dayCount, weekStart });

  const rememberEventMutationOrigins = React.useCallback((originals: CalendarEvent[]) => {
    const origins = pendingEventMutationOriginsRef.current;
    originals.forEach((event) => {
      if (!origins.has(event.id)) origins.set(event.id, event);
    });
    return originals.map((event) => origins.get(event.id) ?? event);
  }, []);

  const clearEventMutationOrigins = React.useCallback((eventIds: Iterable<string>) => {
    const origins = pendingEventMutationOriginsRef.current;
    for (const eventId of eventIds) origins.delete(eventId);
  }, []);

  const clearPendingEventCreation = React.useCallback((creation: PendingEventCreation) => {
    const clearedIds = new Set<string>();
    creation.eventIds.forEach((eventId) => {
      if (pendingEventCreationsRef.current.get(eventId) === creation) {
        pendingEventCreationsRef.current.delete(eventId);
        clearedIds.add(eventId);
      }
    });
    if (clearedIds.size) {
      setPendingCreationEventIds((current) => new Set(
        [...current].filter((eventId) => !clearedIds.has(eventId)),
      ));
    }
  }, []);

  const registerPendingEventCreation = React.useCallback((creation: PendingEventCreation) => {
    creation.eventIds.forEach((eventId) => {
      pendingEventCreationsRef.current.set(eventId, creation);
    });
    setPendingCreationEventIds((current) => new Set([
      ...current,
      ...creation.eventIds,
    ]));
  }, []);

  const cancelPendingEventCreations = React.useCallback((eventIds: ReadonlySet<string>) => {
    const creations = new Set(
      [...eventIds].flatMap((eventId) => {
        const creation = pendingEventCreationsRef.current.get(eventId);
        return creation ? [creation] : [];
      }),
    );
    const cancelledIds = new Set<string>();
    creations.forEach((creation) => {
      if (![...creation.eventIds].every((eventId) => eventIds.has(eventId))) return;
      if (!creation.action?.cancel()) return;
      creation.eventIds.forEach((eventId) => cancelledIds.add(eventId));
    });
    return cancelledIds;
  }, []);

  const cancelSelectedPendingEventCreation = React.useCallback(() => {
    const cancelledIds = cancelPendingEventCreations(selected);
    if (!cancelledIds.size) return false;
    setEvents((current) => current.filter(({ id }) => !cancelledIds.has(id)));
    setSelected((current) => new Set(
      [...current].filter((eventId) => !cancelledIds.has(eventId)),
    ));
    setEventDetailsPreview(null);
    setRightSidebarTab("todos");
    window.requestAnimationFrame(() => {
      frontendDocument.querySelector<HTMLElement>(".calendar-workspace")
        ?.focus({ preventScroll: true });
    });
    return true;
  }, [cancelPendingEventCreations, selected]);

  React.useEffect(() => {
    eventsRef.current = events;
    selectedRef.current = selected;
    visibleRef.current = visibleCalendars;
  }, [events, selected, visibleCalendars]);

  React.useEffect(() => {
    keyboardResizeEdgeRef.current = null;
  }, [selected]);

  React.useEffect(() => {
    setActionToastResourceHold(
      "event-details",
      rightSidebarTab === "events" && eventDetailsFocused ? selected : [],
    );
    return () => clearActionToastResourceHold("event-details");
  }, [eventDetailsFocused, rightSidebarTab, selected]);

  React.useEffect(() => {
    currentCalendarPositionRef.current = { dayCount, weekStart };
  }, [dayCount, weekStart]);

  React.useEffect(() => {
    if (!creationDraft) return;
    const dismissOnOutsidePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Element
        && event.target.closest(".event-creation-preview, [data-event-creation-surface]")
      ) return;
      dismissCreationDraft();
    };
    document.addEventListener("pointerdown", dismissOnOutsidePointerDown, true);
    return () => document.removeEventListener("pointerdown", dismissOnOutsidePointerDown, true);
  }, [creationDraft, dismissCreationDraft]);

  const visibleDays = React.useMemo(
    () => getWeekDays(weekStart, dayCount),
    [dayCount, weekStart],
  );
  // Host layout is fixed for this mounted application. Each layout owns one scroll engine.
  const useCalendarScroll = daily ? useFixedCalendarScroll : useInfiniteCalendarScroll;
  const {
    animateCalendarPosition,
    animateDateNavigation,
    calendarCanvasStyle,
    getVisibleViewStart,
    handleHorizontalScroll,
    navigateDays,
    renderStart,
    renderedDayCount,
    renderedDays,
  } = useCalendarScroll({
    dayCount,
    scrollRef,
    setViewStart: setWeekStart,
    viewStart: weekStart,
  });
  const { displayedEvents, selectedEvents } = React.useMemo(
    () => calendarEventViews(
      events,
      selected,
      eventDetailsPreview,
    ),
    [eventDetailsPreview, events, selected],
  );
  useEventHistoryShortcuts({
    calendarActive: activeSelectionSurface === "calendar" && !creationDraft,
    eventDetailsActive: rightSidebarTab === "events" && !creationDraft,
    selectedEvents,
  });
  const googleEventLoadKey = React.useMemo(
    () => calendars
      .filter((calendar) =>
        calendar.provider === "google" && visibleCalendars.has(calendar.id)
      )
      .map((calendar) => `${calendar.id}:${calendar.backgroundColor}`)
      .sort()
      .join("|"),
    [calendars, visibleCalendars],
  );
  const writableCalendars = React.useMemo(
    () => calendars.filter((calendar) => calendar.writable !== false),
    [calendars],
  );
  const recentHistoryCalendars = React.useMemo(
    () => writableCalendars.filter((calendar) =>
      calendar.provider === "google" && visibleCalendars.has(calendar.id)
    ),
    [visibleCalendars, writableCalendars],
  );
  useRecentEventHistory({
    calendars: recentHistoryCalendars,
    enabled: google.connected,
    onEvents: rememberRecentEventTitles,
  });
  const {
    pastCalendar: defaultPastCalendar,
    futureCalendar: defaultCalendar,
    setPastCalendarId,
    setFutureCalendarId: setDefaultCalendarId,
    calendarForStart,
  } = useEventCalendarDefaults(writableCalendars);
  const technicalitiesCalendar = React.useMemo(
    () => findTechnicalitiesCalendar(writableCalendars),
    [writableCalendars],
  );
  React.useEffect(() => {
    const reload = () => {
      setPreferredTaskCalendarId(frontendStorage.getItem(DEFAULT_TASK_CALENDAR_STORAGE_KEY));
    };
    window.addEventListener(TASK_FOLDERS_CHANGED, reload);
    return () => window.removeEventListener(TASK_FOLDERS_CHANGED, reload);
  }, []);
  const defaultTaskCalendar = React.useMemo(
    () => writableCalendars.find((calendar) => calendar.id === preferredTaskCalendarId)
      ?? technicalitiesCalendar
      ?? defaultCalendar,
    [defaultCalendar, preferredTaskCalendarId, technicalitiesCalendar, writableCalendars],
  );
  const createKeyboardEvent = React.useCallback((mode: EventCreationShortcutMode) => {
    if (!defaultCalendar || !createEventRef.current) {
      return false;
    }
    if (mode !== "now" && selectedEvents.length !== 1) return false;
    const dates = mode === "now"
      ? currentEventCreationDates(new Date())
      : adjacentEventCreationDates(selectedEvents[0], mode);
    const calendar = calendarForStart(dates.start);
    if (!calendar) return false;
    createEventRef.current(
      "New event",
      calendar.id,
      { calendarId: calendar.id, ...dates },
      { focusTitle: true, scrollIntoView: true },
    );
    return true;
  }, [calendarForStart, defaultCalendar, selectedEvents]);
  const visibleTodoistTasks = React.useMemo(
    () => todoistTasks.filter((task) => !isFollowUpTask(task) && !isTaskRefreshSettingsTask(task) && (
      isLocalTask(task)
      || (
        todoistBucketProjectIds.includes(task.projectId)
        && task.projectId !== extractionProject?.id
      ))
    ),
    [extractionProject?.id, todoistBucketProjectIds, todoistTasks],
  );
  const { groupParents: taskGroupParents } = useTodoistGroupPreferences();
  const selectedTasks = React.useMemo(
    () => taskList?.select?.(visibleTodoistTasks, taskGroupParents, now),
    [taskList, visibleTodoistTasks, taskGroupParents, now],
  );
  const sidebarTasks = selectedTasks?.tasks ?? visibleTodoistTasks;
  const sidebarGroups = selectedTasks?.groups ?? todoistCustomGroups;
  const ungroupedTodoistTasks = React.useMemo(
    () => orderTaskTriageTasks(visibleTodoistTasks.filter((task) => isNormalTaskTriageTask(task, taskGroupParents, now))),
    [visibleTodoistTasks, taskGroupParents, now],
  );
  const { pendingTasks: extractedReviewTasks, skipTask: skipExtractedTask } = useTaskReviewSession(extractedTasks, showTaskTriage);
  const { pendingTasks: normalReviewTasks, skipTask: skipNormalTask, previousTask: previousNormalTask, canGoBack: canGoBackNormal } = useTaskReviewSession(ungroupedTodoistTasks, showTaskTriage);
  const { phase: triagePhase, completeFollowUp: completeTaskFollowUpPhase } = useTaskTriagePhase({
    open: showTaskTriage,
    initialMode: taskTriageMode,
    extractedTaskCount: extractedReviewTasks.length,
    normalTaskCount: normalReviewTasks.length,
  });
  const calendarFollowUpReview = useTaskReviewSession(priorityReviewTasks(visibleTodoistTasks, taskGroupParents), showTaskTriage);
  const { pendingTasks: priorityReviewTasksForCalendar, skipTask: skipCalendarFollowUp, previousTask: previousCalendarFollowUp } = calendarFollowUpReview;
  const completeTaskFollowUpTriage = React.useCallback(() => {
    completeTaskFollowUpPhase();
    setTaskTriageMode("normal");
    setShowTaskTriage(normalReviewTasks.length > 0);
  }, [completeTaskFollowUpPhase, normalReviewTasks.length]);
  useCalendarActivityTitle({
    connected: google.connected,
    settingsOpen: showSettings,
    followUpReviewOpen: showFollowUpReview,
    eventViewSelected: rightSidebarTab === "events",
    triagePhase: showTaskTriage ? triagePhase : null,
  });
  const todoistGroups = React.useMemo(() => {
    const groups = new Map<string, string>();
    [...todoistCustomGroups, ...visibleTodoistTasks.flatMap((task) => {
      const { group, triageSourceGroup } = calendarEventDetailsFromTodoistContent(task.content);
      return [group, triageSourceGroup].flatMap((name) => name?.trim() ? [name.trim()] : []);
    })].forEach((group) => {
      if (group.toLocaleLowerCase() !== "ungrouped") {
        groups.set(group.toLocaleLowerCase(), group);
      }
    });
    return [...groups.values()].sort((left, right) => left.localeCompare(right));
  }, [todoistCustomGroups, visibleTodoistTasks]);
  const createFolderFromPicker = React.useCallback((name: string, parent: string | null) => {
    const group = createTaskFolder(frontendStorage, todoistGroups, name, parent);
    setTodoistCustomGroups((current) => [...current, group]);
    window.dispatchEvent(new Event(TASK_FOLDERS_CHANGED));
    return group;
  }, [setTodoistCustomGroups, todoistGroups]);

  useTaskRefreshSync({ token: todoistToken, refreshTasks: refreshTodoist });

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isFollowUpCreationShortcut(event, {
        calendarActive: activeSelectionSurface === "calendar",
        selectedCount: selectedEvents.length,
        editable: isEditableTarget(event.target),
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
      })) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setFollowUpSource(selectedEvents[0]);
    };
    addScopedKeyListener(window, onKey, true);
    return () => removeScopedKeyListener(window, onKey, true);
  }, [activeSelectionSurface, selectedEvents]);

  const refreshFollowUps = followUps.refresh;
  const hasDueFollowUps = followUps.due.length > 0;
  const startTaskTriage = React.useCallback((mode: TaskTriageMode) => {
    if (taskTriage) { taskTriage.open(mode); return; }
    // Background polling owns freshness; opening triage must never wait for sync.
    setTaskTriageMode(mode);
    triageAfterFollowUps.current = hasDueFollowUps;
    setShowFollowUpReview(hasDueFollowUps);
    setShowTaskTriage(!hasDueFollowUps);
  }, [hasDueFollowUps, taskTriage]);

  const openFollowUpReview = async () => {
    try {
      await refreshFollowUps();
      triageAfterFollowUps.current = false;
      setShowFollowUpManager(false);
      setShowFollowUpReview(true);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Follow-ups could not sync"); }
  };

  useTriageLink(Boolean(todoistToken) && !todoistLoading && todoistProjects.length > 0, async (mode) => {
    if (taskTriage) { taskTriage.open(mode); return; }
    if (mode === "extracted") await refreshExtractedTasks();
    setRightSidebarTab("todos");
    triageAfterFollowUps.current = false;
    setTaskTriageMode(mode);
    setShowFollowUpReview(false);
    setShowTaskTriage(true);
  });

  const completeFollowUpReview = React.useCallback(() => {
    setShowFollowUpReview(false);
    if (triageAfterFollowUps.current) {
      triageAfterFollowUps.current = false;
      setShowTaskTriage(true);
    }
  }, []);

  const closeFollowUpReview = React.useCallback(() => {
    triageAfterFollowUps.current = false;
    setShowFollowUpReview(false);
  }, []);

  const scheduledFollowUpOccurrences = React.useRef(new Set<string>());
  const resolveFollowUp = async (item: FollowUp, action: "schedule" | "skip" | "stop") => {
    if (!followUps.connected) throw new Error("Connect Todoist in Settings to sync and resolve follow-ups.");
    if (action === "stop") { await followUps.stop(item.id); return; }
    const current = (await followUps.refresh()).find(({ id }) => id === item.id);
    if (!current || current.nextDue !== item.nextDue) return;
    const occurrence = `${item.id}:${item.nextDue}`;
    if (action === "schedule" && !scheduledFollowUpOccurrences.current.has(occurrence)) {
      const calendar = writableCalendars.find(({ id }) => id === item.event.calendarId) ?? defaultTaskCalendar;
      if (!calendar) throw new Error("Choose an available calendar in Settings before scheduling this follow-up.");
      const event = await scheduleFollowUp(current, calendar);
      scheduledFollowUpOccurrences.current.add(occurrence);
      setEvents((current) => [...current, event]);
      setVisibleCalendars((current) => new Set(current).add(calendar.id));
      setWeekStart(calendarViewStart(new Date()));
    }
    await followUps.advance(current);
    scheduledFollowUpOccurrences.current.delete(occurrence);
  };

  const setDefaultTaskCalendarId = React.useCallback((calendarId: string) => {
    setPreferredTaskCalendarId(calendarId);
    frontendStorage.setItem(DEFAULT_TASK_CALENDAR_STORAGE_KEY, calendarId);
    window.dispatchEvent(new Event(TASK_FOLDERS_CHANGED));
  }, []);

  const clearEventSelection = React.useCallback(() => {
    deactivatedEventFocusRef.current = null;
    selectionAnchorRef.current = null;
    setEventDetailsPreview(null);
    setSelected(new Set());
    setRightSidebarTab("todos");
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      activeElement.matches(".calendar-event, .all-day-event")
    ) {
      activeElement.blur();
    }
  }, []);

  const clearEventSearchCache = React.useCallback(() => {
    eventSearchCacheRef.current.forEach(({ controller }) => controller.abort());
    eventSearchCacheRef.current.clear();
  }, []);

  const updateCalendarTaskDropProjection = React.useCallback((
    next: CalendarTaskDropProjection | null,
  ) => {
    const current = calendarTaskDropProjectionRef.current;
    if (
      current?.group === next?.group
      && current?.target?.edge === next?.target?.edge
      && current?.target?.taskId === next?.target?.taskId
      && current?.items.length === next?.items.length
    ) return;
    calendarTaskDropProjectionRef.current = next;
    setCalendarTaskDropProjection(next);
  }, []);

  const clearTodoistDropFeedback = React.useCallback(() => {
    const todoTarget = frontendDocument.querySelector<HTMLElement>("[data-todo-drop-target='true']");
    todoTarget?.removeAttribute("data-drag-over");
    todoTarget?.removeAttribute("data-drag-blocked");
    todoDropGroupRef.current?.removeAttribute("data-calendar-drag-over");
    todoDropGroupRef.current = null;
    todoDropActiveRef.current = false;
    updateCalendarTaskDropProjection(null);
  }, [updateCalendarTaskDropProjection]);

  const setEventSearchOpen = React.useCallback((open: boolean) => {
    if (!open) clearEventSearchCache();
    setShowEventSearch(open);
  }, [clearEventSearchCache]);

  const navigateToVisibleEvent = React.useCallback((event: CalendarEvent) => {
    const eventKey = calendarEventKey(event.calendarId, event.id);
    selectionAnchorRef.current = eventKey;
    dismissCreationDraft();
    setActiveSelectionSurface("calendar");
    setSelected(new Set([event.id]));
    setRightSidebarTab("events");
  }, [dismissCreationDraft]);

  const previewVisibleEventFromPointer = React.useCallback((event: CalendarEvent) => {
    navigateToVisibleEvent(event);
    visibleEventFinderInputRef.current?.focus({ preventScroll: true });
  }, [navigateToVisibleEvent]);

  const openEventSearch = React.useCallback(() => {
    setShowVisibleEventFinder(false);
    setShowDateCommandDialog(false);
    setShowSettings(false);
    setShowShortcuts(false);
    setShowEventSearch(true);
  }, []);

  const openVisibleEventFinder = React.useCallback(() => {
    setEventSearchOpen(false);
    clearEventSelection();
    setShowDateCommandDialog(false);
    setShowSettings(false);
    setShowShortcuts(false);
    setShowVisibleEventFinder(true);
    visibleEventFinderInputRef.current?.select();
  }, [clearEventSelection, setEventSearchOpen]);

  React.useEffect(() => frontendHost().mountCalendarSearch?.({
    find: openVisibleEventFinder,
    search: openEventSearch,
  }), [openEventSearch, openVisibleEventFinder]);

  const transitionDateCommandDialog = React.useCallback((open: boolean) => {
    const update = () => setShowDateCommandDialog(open);
    const transitionDocument = document as Document & {
      startViewTransition?: (callback: () => void) => unknown;
    };
    if (
      !transitionDocument.startViewTransition
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      update();
      return;
    }
    transitionDocument.startViewTransition(() => flushSync(update));
  }, []);

  const closeDateCommand = React.useCallback(() => {
    transitionDateCommandDialog(false);
  }, [transitionDateCommandDialog]);

  const openDateCommand = React.useCallback(() => {
    setEventSearchOpen(false);
    setShowVisibleEventFinder(false);
    setShowSettings(false);
    setShowShortcuts(false);
    setSidebarOpen(true);
    transitionDateCommandDialog(true);
  }, [setEventSearchOpen, transitionDateCommandDialog]);

  React.useLayoutEffect(() => {
    if (!showDateCommandDialog) return;
    dateCommandDialogInputRef.current?.focus({ preventScroll: true });
  }, [showDateCommandDialog]);

  const navigateToDateCommand = React.useCallback((date: Date) => {
    closeDateCommand();
    dismissCreationDraft();
    clearEventSelection();
    setWeekStart(startOfDay(date));
  }, [clearEventSelection, closeDateCommand, dismissCreationDraft]);

  React.useEffect(
    () => () => clearEventSearchCache(),
    [clearEventSearchCache],
  );

  const persistCalendarPosition = React.useCallback((position: CalendarPosition) => {
    try {
      frontendStorage.setItem(
        CALENDAR_POSITION_STORAGE_KEY,
        serializeCalendarPosition(position),
      );
    } catch {
      // The calendar remains usable when storage is disabled or unavailable.
    }
  }, []);

  const goToToday = useCalendarOpening({ setNow, scrollRef, pixelsPerMinute, setViewStart: setWeekStart });
  React.useEffect(() => {
    const persistCurrentPosition = () => {
      const current = currentCalendarPositionRef.current;
      const visibleViewStart = getVisibleViewStart(
        current.weekStart,
        current.dayCount,
      );
      persistCalendarPosition({
        dayCount: current.dayCount,
        scrollTop: scrollRef.current?.scrollTop ?? 0,
        viewStart: visibleViewStart.toISOString(),
      });
    };
    window.addEventListener("pagehide", persistCurrentPosition);
    return () => {
      window.removeEventListener("pagehide", persistCurrentPosition);
      if (positionScrollTimerRef.current !== null) {
        window.clearTimeout(positionScrollTimerRef.current);
      }
      if (positionAnimationTimerRef.current !== null) {
        window.clearTimeout(positionAnimationTimerRef.current);
      }
    };
  }, [getVisibleViewStart, persistCalendarPosition, setDayCount]);

  const commitCalendarPosition = React.useCallback((position: CalendarPosition) => {
    positionHistoryRef.current = pushCalendarPosition(
      positionHistoryRef.current,
      position,
    );
    persistCalendarPosition(position);
  }, [persistCalendarPosition]);

  const changeDayCount = React.useCallback((nextDayCount: number) => {
    const normalized = normalizeDayCount(nextDayCount, maxDays);
    const current = currentCalendarPositionRef.current;
    if (normalized === current.dayCount) return;
    currentCalendarPositionRef.current = {
      dayCount: normalized,
      weekStart: current.weekStart,
    };
    commitCalendarPosition({
      dayCount: normalized,
      scrollTop: scrollRef.current?.scrollTop ?? 0,
      viewStart: current.weekStart.toISOString(),
    });
    setDayCount(normalized);
  }, [commitCalendarPosition, setDayCount, maxDays]);

  React.useEffect(() => {
    if (applyingPositionHistoryRef.current) return;
    const frame = window.requestAnimationFrame(() => {
      commitCalendarPosition({
        dayCount,
        scrollTop: scrollRef.current?.scrollTop ?? 0,
        viewStart: weekStart.toISOString(),
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [commitCalendarPosition, dayCount, weekStart]);

  const applyCalendarPosition = React.useCallback((position: CalendarPosition) => {
    applyingPositionHistoryRef.current = true;
    lastObservedScrollTopRef.current = position.scrollTop;
    persistCalendarPosition(position);
    if (positionAnimationTimerRef.current !== null) {
      window.clearTimeout(positionAnimationTimerRef.current);
    }
    const targetDate = new Date(position.viewStart);
    const direction = navigationDirection(targetDate, weekStart);
    setDayCount(position.dayCount);
    setWeekStart(targetDate);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        animateCalendarPosition(direction, position.scrollTop);
        positionAnimationTimerRef.current = window.setTimeout(() => {
          positionAnimationTimerRef.current = null;
          applyingPositionHistoryRef.current = false;
        }, 420);
      });
    });
  }, [animateCalendarPosition, persistCalendarPosition, setDayCount, weekStart]);

  const travelCalendarPosition = React.useCallback((direction: "redo" | "undo") => {
    const history = positionHistoryRef.current;
    const result = direction === "undo"
      ? undoCalendarPosition(history)
      : redoCalendarPosition(history);
    positionHistoryRef.current = result.history;
    if (!result.position) return false;
    applyCalendarPosition(result.position);
    return true;
  }, [applyCalendarPosition]);

  const handleCalendarScroll = React.useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      if (!calendarViewportReady(event.currentTarget)) return;
      handleHorizontalScroll(event);
      if (applyingPositionHistoryRef.current) return;
      const scrollTop = event.currentTarget.scrollTop;
      if (Math.abs(scrollTop - lastObservedScrollTopRef.current) < 1) return;
      lastObservedScrollTopRef.current = scrollTop;
      if (positionScrollTimerRef.current !== null) {
        window.clearTimeout(positionScrollTimerRef.current);
      }
      positionScrollTimerRef.current = window.setTimeout(() => {
        positionScrollTimerRef.current = null;
        const current = currentCalendarPositionRef.current;
        commitCalendarPosition({
          dayCount: current.dayCount,
          scrollTop,
          viewStart: current.weekStart.toISOString(),
        });
      }, 180);
    },
    [commitCalendarPosition, handleHorizontalScroll],
  );

  const importGoogleCalendars = React.useCallback(async () => {
    await loadGoogleAccounts();
    const status = browserGoogleStatus();
    setGoogle(status);
    if (!status.connected) return;
    const data = await loadBrowserGoogleCalendars();
    setGoogle(browserGoogleStatus());
    if (!data.calendars.length && data.errors.length) {
      throw new Error(data.errors[0].message);
    }
    const failedAccountIds = new Set(data.errors.map((error) => error.accountId));
    setCalendars((current) => reconcileImportedGoogleCalendars(
      current,
      data.calendars,
      failedAccountIds,
    ));
    setVisibleCalendars((current) => reconcileImportedGoogleVisibility(
      current,
      data.calendars,
      failedAccountIds,
    ));
    setEvents((current) => reconcileImportedGoogleEvents(
      current,
      data.calendars,
      failedAccountIds,
    ));
    if (data.errors.length) {
      toast.warning(`${data.errors.length} Google ${data.errors.length === 1 ? "account" : "accounts"} could not be refreshed`);
    }
  }, []);

  const connectGoogle = React.useCallback(async () => {
    setSyncing(true);
    try {
      await connectGoogleAccount();
      if (demo) {
        router.replace("/");
        router.refresh();
        return;
      }
      await importGoogleCalendars();
      toast.success("Google Calendar connected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Google connection failed");
    } finally {
      setSyncing(false);
    }
  }, [demo, importGoogleCalendars, router]);

  React.useEffect(() => {
    if (demo) return;
    const timer = window.setTimeout(() => {
      void importGoogleCalendars().catch((error) => {
        toast.error(error instanceof Error ? error.message : "Google import failed");
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [demo, importGoogleCalendars]);

  const loadGoogleEvents = React.useCallback(async (
    request: GoogleEventLoadRequest,
  ) => {
    if (!google.connected) return false;
    if (hasActiveActionToast()) {
      console.debug("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:REFRESH] skipped while action is active");
      return false;
    }
    const active = calendars.filter(
      (calendar) => calendar.provider === "google" && visibleCalendars.has(calendar.id),
    );
    if (!active.length) {
      googleEventsLoadControllerRef.current?.abort();
      googleEventsLoadControllerRef.current = null;
      googleEventsLoadVersionRef.current += 1;
      setEvents([]);
      return true;
    }
    googleEventsLoadControllerRef.current?.abort();
    const controller = new AbortController();
    googleEventsLoadControllerRef.current = controller;
    const loadVersion = ++googleEventsLoadVersionRef.current;
    setSyncing(true);
    const params = new URLSearchParams({
      timeMin: new Date(request.range.start).toISOString(),
      timeMax: new Date(request.range.end).toISOString(),
    });
    active.forEach((calendar) => {
      params.append("sourceId", calendar.id);
      params.append("color", calendar.backgroundColor);
      params.append("textColor", calendar.foregroundColor);
    });
    try {
      const noteGeneration = notesGeneration();
      const data = await loadBrowserGoogleEvents({
        calendars: active,
        signal: controller.signal,
        timeMax: params.get("timeMax")!,
        timeMin: params.get("timeMin")!,
      });
      // Account reads settle individually, including aborts when a retained panel hides.
      // Leave cancelled ranges uncovered so reconnecting can request them again.
      if (
        controller.signal.aborted
        || loadVersion !== googleEventsLoadVersionRef.current
        || request.key !== googleEventsDesiredRangeRef.current?.key
      ) return false;
      data.events = reconcileServerNotes(data.events ?? [], noteGeneration);
      setGoogle(browserGoogleStatus());
      const failedAccountIds = new Set(
        data.errors?.map((error) => error.accountId) ?? [],
      );
      const loadedEvents = request.mode === "merge"
        ? mergeGoogleEventsForRange(
            eventsRef.current,
            data.events ?? [],
            failedAccountIds,
            new Set(active.map((calendar) => calendar.id)),
            request.range.start,
            request.range.end,
          )
        : mergeGoogleEventsAfterPartialSync(
            eventsRef.current,
            data.events ?? [],
            failedAccountIds,
          );
      const reconciliation = reconcileOptimisticCalendarEvents(
        loadedEvents,
        pendingTodoistCalendarEventsRef.current.values(),
        pendingTodoistCalendarRemovalIdsRef.current,
      );
      reconciliation.confirmedIds.forEach((eventId) => {
        pendingTodoistCalendarEventsRef.current.delete(eventId);
      });
      reconciliation.confirmedRemovalIds.forEach((eventId) => {
        pendingTodoistCalendarRemovalIdsRef.current.delete(eventId);
      });
      if (
        reconciliation.preservedIds.length
        || reconciliation.confirmedIds.length
        || reconciliation.suppressedRemovalIds.length
        || reconciliation.confirmedRemovalIds.length
      ) {
        console.debug("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:REFRESH] reconciled optimistic events", {
          confirmedIds: reconciliation.confirmedIds,
          confirmedRemovalIds: reconciliation.confirmedRemovalIds,
          preservedIds: reconciliation.preservedIds,
          providerEventCount: loadedEvents.length,
          suppressedRemovalIds: reconciliation.suppressedRemovalIds,
        });
      }
      const syncProtectedEventIds = new Set([
        ...pendingEventMutationOriginsRef.current.keys(),
        ...getActionToastSyncProtectedResourceIds(),
      ]);
      const eventsWithPendingUpdates = preservePendingCalendarEventUpdates(
        reconciliation.events,
        eventsRef.current,
        syncProtectedEventIds,
      );
      const refreshedSelection = reconcileRefreshedEventSelection(
        eventsRef.current,
        eventsWithPendingUpdates,
        selectedRef.current,
      );
      const previousAnchor = selectionAnchorRef.current;
      const previousAnchorEvent = previousAnchor
        ? eventsRef.current.find((event) =>
            calendarEventKey(event.calendarId, event.id) === previousAnchor
          )
        : null;
      const replacementAnchorId = previousAnchorEvent
        ? refreshedSelection.selectedIdReplacements.get(previousAnchorEvent.id)
        : null;
      const replacementAnchorEvent = replacementAnchorId
        ? refreshedSelection.events.find((event) => event.id === replacementAnchorId)
        : null;
      if (replacementAnchorEvent) {
        selectionAnchorRef.current = calendarEventKey(
          replacementAnchorEvent.calendarId,
          replacementAnchorEvent.id,
        );
      }

      const deactivatedFocus = deactivatedEventFocusRef.current;
      if (deactivatedFocus) {
        const replacementFocusId = refreshedSelection.selectedIdReplacements.get(
          deactivatedFocus.eventId,
        );
        const replacementFocusEvent = replacementFocusId
          ? refreshedSelection.events.find((event) => event.id === replacementFocusId)
          : null;
        if (replacementFocusEvent) {
          deactivatedEventFocusRef.current = {
            eventId: replacementFocusEvent.id,
            eventKey: calendarEventKey(
              replacementFocusEvent.calendarId,
              replacementFocusEvent.id,
            ),
          };
        }
        pendingRenderedEventFocusRef.current = deactivatedEventFocusRef.current;
      }

      if (!data.errors?.length) lastSuccessfulCalendarSyncRef.current = Date.now();
      rememberRecentEventTitles(refreshedSelection.events);
      setEvents(refreshedSelection.events);
      setSelected(refreshedSelection.selectedIds);
      if (data.errors?.length) {
        const reconnectAccountIds = new Set(
          data.errors
            .filter((error) => /reconnect|not connected/i.test(error.message))
            .map((error) => error.accountId),
        );
        if (reconnectAccountIds.size) {
          setGoogle((current) => {
            const accounts = current.accounts.map((account) => reconnectAccountIds.has(account.id)
              ? { ...account, status: "expired" as const }
              : account);
            return {
              ...current,
              accounts,
              connected: accounts.some((account) => account.status === "active"),
            };
          });
          toast.error(
            `${reconnectAccountIds.size} Google ${reconnectAccountIds.size === 1 ? "account needs" : "accounts need"} to be reconnected`,
            {
              action: {
                label: "Reconnect",
                onClick: () => void connectGoogle(),
              },
            },
          );
        } else {
          const accountCount = new Set(data.errors.map((error) => error.accountId)).size;
          toast.warning(`${accountCount} Google ${accountCount === 1 ? "account" : "accounts"} could not sync`);
        }
      }
      return true;
    } catch (error) {
      if (loadVersion !== googleEventsLoadVersionRef.current) return false;
      if (error instanceof DOMException && error.name === "AbortError") return false;
      toast.error(error instanceof Error ? error.message : "Calendar sync failed");
      return false;
    } finally {
      if (googleEventsLoadControllerRef.current === controller) {
        googleEventsLoadControllerRef.current = null;
      }
      if (loadVersion === googleEventsLoadVersionRef.current) setSyncing(false);
    }
  }, [calendars, connectGoogle, google.connected, rememberRecentEventTitles, visibleCalendars]);

  React.useEffect(() => {
    loadGoogleEventsRef.current = loadGoogleEvents;
  }, [loadGoogleEvents]);

  const processGoogleEventRangeQueue = React.useCallback(() => {
    if (googleEventsRangeWorkerRef.current) return;
    const worker = (async () => {
      while (true) {
        const target = googleEventsDesiredRangeRef.current;
        if (!target) return;
        const plan = planCalendarEventLoad(
          target.key,
          target.range,
          googleEventsCoverageRef.current,
          target.forceReplaceRevision !== null,
        );
        if (!plan) return;

        const loaded = await loadGoogleEventsRef.current({
          key: target.key,
          mode: plan.mode,
          range: plan.range,
        });
        if (!loaded) {
          const latestTarget = googleEventsDesiredRangeRef.current;
          if (
            latestTarget
            && (
              latestTarget.key !== target.key
              || latestTarget.revision !== target.revision
            )
          ) continue;
          return;
        }
        const currentTarget = googleEventsDesiredRangeRef.current;
        if (!currentTarget || currentTarget.key !== target.key) continue;

        googleEventsCoverageRef.current = includeCalendarEventLoadRange(
          target.key,
          googleEventsCoverageRef.current,
          plan.range,
          plan.mode === "replace",
        );
        if (
          plan.mode === "replace"
          && currentTarget.forceReplaceRevision === target.forceReplaceRevision
        ) {
          googleEventsDesiredRangeRef.current = {
            ...currentTarget,
            forceReplaceRevision: null,
          };
        }
      }
    })();
    googleEventsRangeWorkerRef.current = worker;
    void worker.finally(() => {
      if (googleEventsRangeWorkerRef.current === worker) {
        googleEventsRangeWorkerRef.current = null;
      }
    });
  }, []);

  React.useEffect(() => () => googleEventsLoadControllerRef.current?.abort(), []);

  React.useEffect(() => {
    if (!google.connected || !googleEventLoadKey) {
      googleEventsLoadControllerRef.current?.abort();
      googleEventsCoverageRef.current = null;
      googleEventsDesiredRangeRef.current = null;
      return;
    }
    const previousTarget = googleEventsDesiredRangeRef.current;
    const revision = (previousTarget?.revision ?? 0) + 1;
    const keyChanged = previousTarget?.key !== googleEventLoadKey;
    if (keyChanged) {
      googleEventsLoadControllerRef.current?.abort();
      googleEventsCoverageRef.current = null;
    }
    googleEventsDesiredRangeRef.current = {
      forceReplaceRevision: keyChanged
        ? revision
        : previousTarget?.forceReplaceRevision ?? null,
      key: googleEventLoadKey,
      range: {
        end: addDays(renderStart, renderedDayCount).getTime(),
        start: renderStart.getTime(),
      },
      revision,
    };
    const timer = window.setTimeout(processGoogleEventRangeQueue, 0);
    return () => window.clearTimeout(timer);
  }, [google.connected, googleEventLoadKey, processGoogleEventRangeQueue, renderStart, renderedDayCount]);

  const requestCalendarRefresh = React.useCallback(() => {
    if (todoistConnected) {
      void refreshTodoist().catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : "Task sync failed");
      });
    }
    if (!google.connected || !googleEventLoadKey) return;
    const previousTarget = googleEventsDesiredRangeRef.current;
    const revision = (previousTarget?.revision ?? 0) + 1;
    googleEventsDesiredRangeRef.current = {
      forceReplaceRevision: revision,
      key: googleEventLoadKey,
      range: {
        end: addDays(renderStart, renderedDayCount).getTime(),
        start: renderStart.getTime(),
      },
      revision,
    };
    processGoogleEventRangeQueue();
  }, [google.connected, googleEventLoadKey, processGoogleEventRangeQueue, refreshTodoist, renderStart, renderedDayCount, todoistConnected]);

  useGoogleCalendarRefresh({
    canRefresh: () => !hasActiveActionToast() && !googleEventsRangeWorkerRef.current,
    lastRefreshedAt: () => lastSuccessfulCalendarSyncRef.current,
    enabled: google.connected,
    onRefresh: requestCalendarRefresh,
  });

  const searchEvents = React.useCallback(
    async (
      query: string,
      timeRange: EventSearchTimeRange,
      signal: AbortSignal,
      onPartialResults: (results: CalendarEvent[]) => void,
      sourceCalendarId?: string,
    ) => {
      const searchedAt = new Date();
      const loadedResults = searchLoadedEvents(
        sourceCalendarId ? eventsRef.current.filter(event => event.calendarId === sourceCalendarId) : eventsRef.current,
        query,
        searchedAt,
        timeRange,
      );
      const googleCalendars = google.connected
        ? calendars.filter((calendar) => calendar.provider === "google" && (!sourceCalendarId || calendar.id === sourceCalendarId))
        : [];
      if (!googleCalendars.length) return loadedResults;
      onPartialResults(loadedResults);

      const calendarKey = googleCalendars
        .map((calendar) => calendar.id)
        .sort()
        .join("|");
      const cacheKey = `${calendarKey}:${timeRange}:${providerEventSearchQuery(query)}`;
      let cacheEntry = eventSearchCacheRef.current.get(cacheKey);
      if (cacheEntry && cacheEntry.expiresAt <= Date.now()) {
        cacheEntry.controller.abort();
        eventSearchCacheRef.current.delete(cacheKey);
        cacheEntry = undefined;
      }
      if (!cacheEntry) {
        const controller = new AbortController();
        const promise = searchGoogleEvents(
          query,
          googleCalendars,
          searchedAt,
          controller.signal,
          "broad",
          timeRange,
        );
        cacheEntry = {
          controller,
          events: null,
          expiresAt: Date.now() + EVENT_SEARCH_CACHE_TTL_MS,
          promise,
        };
        const createdEntry = cacheEntry;
        eventSearchCacheRef.current.set(cacheKey, createdEntry);
        void promise.then(
          (events) => {
            if (eventSearchCacheRef.current.get(cacheKey) === createdEntry) {
              createdEntry.events = events;
            }
          },
          () => {
            if (eventSearchCacheRef.current.get(cacheKey) === createdEntry) {
              eventSearchCacheRef.current.delete(cacheKey);
            }
          },
        );
      }

      let broadResults = cacheEntry.events
        ? searchLoadedEvents(cacheEntry.events, query, searchedAt, timeRange)
        : [];
      let exactResults: CalendarEvent[] = [];
      const reportResults = () => onPartialResults(mergeCalendarSearchResults(
        [loadedResults, exactResults, broadResults],
        searchedAt,
        timeRange,
      ));
      if (broadResults.length) reportResults();

      const exactPromise = searchGoogleEvents(
        query,
        googleCalendars,
        searchedAt,
        signal,
        "exact",
        timeRange,
      ).then((events) => {
        exactResults = searchLoadedEvents(events, query, searchedAt, timeRange);
        reportResults();
        return exactResults;
      }, (error: unknown) => {
        if (error instanceof IncompleteEventSearchError) {
          exactResults = searchLoadedEvents(error.events, query, searchedAt, timeRange);
          reportResults();
        }
        throw error;
      });
      const broadPromise = cacheEntry.promise.then((events) => {
        broadResults = searchLoadedEvents(events, query, searchedAt, timeRange);
        reportResults();
        return broadResults;
      }, (error: unknown) => {
        if (error instanceof IncompleteEventSearchError) {
          broadResults = searchLoadedEvents(error.events, query, searchedAt, timeRange);
          reportResults();
        }
        throw error;
      });
      const [exactOutcome, broadOutcome] = await Promise.allSettled([
        exactPromise,
        broadPromise,
      ]);
      if (signal.aborted) throw new DOMException("Search aborted", "AbortError");
      if (exactOutcome.status === "rejected") throw exactOutcome.reason;
      if (broadOutcome.status === "rejected") throw broadOutcome.reason;
      return mergeCalendarSearchResults(
        [loadedResults, exactResults, broadResults],
        searchedAt,
        timeRange,
      );
    },
    [calendars, google.connected],
  );

  const selectionHistory = React.useRef(new EventSelectionHistory());
  React.useLayoutEffect(() => {
    const anchor = selectedEvents.length === 1 ? selectedEvents[0] : selectedEvents.find(
      (item) => calendarEventKey(item.calendarId, item.id) === selectionAnchorRef.current,
    );
    if (anchor) selectionHistory.current.select(anchor);
  }, [selectedEvents, selectionHistory]);

  const revealEventLocation = React.useCallback((event: EventLocation) => {
    const targetDate = startOfDay(parseISO(event.start));
    pendingEventNavigationRef.current = {
      calendarId: event.calendarId,
      direction: navigationDirection(targetDate, startOfDay(weekStart)),
      eventId: event.id,
    };
    setVisibleCalendars((current) => current.has(event.calendarId)
      ? current : new Set(current).add(event.calendarId));
    selectionAnchorRef.current = calendarEventKey(event.calendarId, event.id);
    setSelected(new Set([event.id]));
    setWeekStart(targetDate);
  }, [weekStart]);

  const navigateToSearchEvent = React.useCallback((event: CalendarEvent) => {
    setEventSearchOpen(false);
    setEvents((current) => [
      ...current.filter(
        (candidate) =>
          candidate.id !== event.id || candidate.calendarId !== event.calendarId,
      ),
      event,
    ]);
    revealEventLocation(event);
  }, [revealEventLocation, setEventSearchOpen]);

  const travelEventSelection = React.useCallback((direction: "back" | "forward") => {
    const target = selectionHistory.current.travel(direction, {
      viewStart: getVisibleViewStart(weekStart, dayCount),
      scrollTop: scrollRef.current?.scrollTop ?? 0,
    }, dayCount, selected.size > 0);
    if (!target) return;
    eventNavigationHistoryRef.current.length = 0;
    pendingPresentNavigationRef.current = null;
    setActiveSelectionSurface("calendar");
    setEventDetailsPreview(null);
    if ("id" in target) {
      revealEventLocation(target);
    } else {
      pendingEventNavigationRef.current = null;
      clearEventSelection();
      setWeekStart(target.viewStart);
      if (scrollRef.current) scrollRef.current.scrollTop = target.scrollTop;
    }
  }, [clearEventSelection, dayCount, getVisibleViewStart, revealEventLocation, selected.size, selectionHistory, weekStart]);

  const editSearchMatches = React.useCallback((matches: CalendarEvent[]) => {
    const selection = selectSearchMatches(eventsRef.current, matches, calendars);
    if (!selection.length) {
      toast.error("No editable matches. Search again or choose a writable calendar.");
      return;
    }
    dismissCreationDraft();
    setEventDetailsPreview(null);
    setEventSearchOpen(false);
    setShowVisibleEventFinder(false);
    setEvents(current => mergeSearchSnapshots(current, selection));
    setSelected(new Set(selection.map(event => event.id)));
    selectionAnchorRef.current = calendarEventKey(selection[0].calendarId, selection[0].id);
    setActiveSelectionSurface("calendar");
    setRightSidebarTab("events");
    window.requestAnimationFrame(() => {
      frontendDocument.querySelector<HTMLElement>(".event-sidebar-panel")?.focus({ preventScroll: true });
    });
  }, [calendars, dismissCreationDraft, setEventSearchOpen]);

  const navigateToSearchTask = React.useCallback((task: TodoistTask) => {
    setEventSearchOpen(false);
    clearEventSelection();
    setSidebarOpen(true);
    setRightSidebarTab("todos");
    setPendingTodoistFocusTaskId(task.id);
  }, [clearEventSelection, setEventSearchOpen]);
  const handleTodoistTaskFocus = React.useCallback(() => {
    setPendingTodoistFocusTaskId(null);
  }, []);

  React.useEffect(() => {
    const target = pendingEventNavigationRef.current;
    if (!target) return;
    if (!selected.has(target.eventId)) {
      pendingEventNavigationRef.current = null;
      return;
    }
    const eventExists = events.some(
      (event) =>
        event.id === target.eventId && event.calendarId === target.calendarId,
    );
    if (!eventExists) return;

    const frame = window.requestAnimationFrame(() => {
      const element = [...frontendDocument.querySelectorAll<HTMLElement>(
        "[data-calendar-event-id]",
      )].find(
        (candidate) =>
          candidate.dataset.calendarEventId === target.eventId
          && candidate.dataset.calendarId === target.calendarId,
      );
      if (!element) return;
      pendingEventNavigationRef.current = null;
      element.focus({ preventScroll: true });
      animateDateNavigation(target.direction, element);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [animateDateNavigation, events, renderStart, selected, weekStart]);

  const persistMovedEvents = React.useCallback(
    async (
      moved: CalendarEvent[],
      reportProgress?: (message: string) => void,
      sendUpdates: GoogleSendUpdates = "none",
      originals: CalendarEvent[] = moved,
      retryNotFoundEventIds: ReadonlySet<string> = new Set(),
    ) => {
      const googleEvents = moved.filter((event) => event.provider === "google");
      if (!googleEvents.length) return [];
      const originalsById = new Map(originals.map((event) => [event.id, event]));
      setSyncing(true);
      try {
        const { failed } = await runMutationBatch(
          googleEvents,
          async (event) => {
            const result = await updateGoogleEvent(
              event,
              sendUpdatesForEvent(event, sendUpdates),
              originalsById.get(event.id)?.calendarId,
              retryNotFoundEventIds.has(event.id),
            );
            if (selectionAnchorRef.current === calendarEventKey(event.calendarId, event.id)) {
              const saved = applyGoogleEventSaveResult(event, result);
              selectionAnchorRef.current = calendarEventKey(saved.calendarId, saved.id);
            }
            setEvents((current) => current.map((candidate) =>
              candidate.id === event.id && candidate.calendarId === event.calendarId
                ? applyGoogleEventSaveResult(candidate, result) : candidate));
          },
          (completed, total) => reportProgress?.(`Saving event changes… ${completed}/${total}`),
        );
        return failed.map(({ item }) => item.id);
      } finally {
        setSyncing(false);
      }
    },
    [],
  );

  const cancelActiveInteraction = React.useCallback(() => {
    clearActionToastResourceHold("calendar-pointer");
    if (creationRef.current) {
      creationRef.current = null;
      setCreationRange(null);
      setCreationCalendarId(null);
      return true;
    }

    const resize = resizeRef.current;
    if (resize) {
      resizeRef.current = null;
      setEvents((current) =>
        current.map((event) =>
          event.id === resize.original.id ? resize.original : event,
        ),
      );
      return true;
    }

    const drag = dragRef.current;
    if (!drag) return false;

    dragRef.current = null;
    setActiveEventDrag(null);
    if (drag.duplicateOnDrag && drag.copiesCreated) {
      const copyIds = new Set(drag.ids);
      setEvents((current) => current.filter(({ id }) => !copyIds.has(id)));
      setSelected(drag.previousSelection);
    } else {
      setEvents((current) => restoreEventSnapshots(current, drag.originals));
    }
    clearTodoistDropFeedback();
    return true;
  }, [clearTodoistDropFeedback]);

  React.useEffect(() => {
    const handlePointerMove = (pointer: PointerEvent) => {
      if (eventSelectionRef.current) {
        const selection = eventSelectionRef.current;
        if (isEventDragActivated(selection, pointer)) {
          eventSelectionRef.current = null;
        }
      }

      if (resizeRef.current) {
        const resize = resizeRef.current;
        resize.minuteDelta = snapMinutes(
          (pointer.clientY - resize.startY) / pixelsPerMinute,
        );
        const resized = resizeEvent(
          resize.original,
          resize.edge,
          resize.minuteDelta,
        );
        setEvents((current) =>
          current.map((event) =>
            event.id === resize.original.id ? resized : event,
          ),
        );
      }

      if (dragRef.current) {
        const drag = dragRef.current;
        const offsetX = pointer.clientX - drag.startX;
        const offsetY = pointer.clientY - drag.startY;
        if (!drag.hasDragged) {
          if (!isEventDragActivated(drag, pointer)) return;
          drag.hasDragged = true;
          if (drag.duplicateOnDrag) {
            const nonce = Date.now();
            const copies = drag.originals.map((event, index) => {
              const providerEventId = event.provider === "google"
                ? createGoogleCompatibleEventId()
                : undefined;
              return {
                ...event,
                id: providerEventId
                  ? `${event.calendarId}:${providerEventId}`
                  : `copy-drag-${nonce}-${index}`,
                providerEventId,
                createdAt: new Date(nonce + index).toISOString(),
              };
            });
            const copiesBySourceId = new Map(
              drag.originals.map((source, index) => [source.id, copies[index]]),
            );
            drag.items = drag.items.map((item) => ({
              ...item,
              event: copiesBySourceId.get(item.event.id) ?? item.event,
            }));
            drag.originals = copies;
            drag.ids = copies.map(({ id }) => id);
            drag.copiesCreated = true;
            setEvents((current) => [...current, ...copies]);
            setSelected(new Set(drag.ids));
          }
        }
        const todoTarget = frontendDocument.querySelector<HTMLElement>("[data-todo-drop-target='true']");
        const todoRect = todoTarget?.getBoundingClientRect();
        const todoistCandidates = partitionCalendarEventsForTodoist(
          drag.originals,
          calendars,
        );
        const isOverTodoTarget = Boolean(
          todoRect
          && pointer.clientX >= todoRect.left
          && pointer.clientX <= todoRect.right
          && pointer.clientY >= todoRect.top
          && pointer.clientY <= todoRect.bottom,
        );
        if (todoDropActiveRef.current !== isOverTodoTarget) {
          todoDropActiveRef.current = isOverTodoTarget;
          if (isOverTodoTarget) setRightSidebarTab("todos");
        }
        todoTarget?.toggleAttribute(
          "data-drag-over",
          isOverTodoTarget && todoistCandidates.eligible.length > 0,
        );
        todoTarget?.toggleAttribute(
          "data-drag-blocked",
          isOverTodoTarget && todoistCandidates.eligible.length === 0,
        );
        const pointedElement = isOverTodoTarget && todoistCandidates.eligible.length > 0
          ? document.elementFromPoint(pointer.clientX, pointer.clientY)
          : null;
        const pointedGroup = pointedElement
          ?.closest<HTMLElement>("[data-unplan-group]")
          ?? (isOverTodoTarget && todoistCandidates.eligible.length > 0
            ? frontendDocument.querySelector<HTMLElement>("[data-unplan-group='Ungrouped']")
            : null);
        if (pointedGroup) {
          const group = pointedGroup.dataset.unplanGroup ?? "Ungrouped";
          const currentProjection = calendarTaskDropProjectionRef.current;
          const pointerInsideProjection = currentProjection?.group === group
            && Array.from(
              pointedGroup.querySelectorAll<HTMLElement>(".todo-event-drop-projection"),
            ).some((projection) => {
              const rect = projection.getBoundingClientRect();
              return pointer.clientY >= rect.top && pointer.clientY <= rect.bottom;
            });
          const taskShells = Array.from(
            pointedGroup.querySelectorAll<HTMLElement>("[data-task-shell-id]"),
          );
          const target = pointerInsideProjection
            ? currentProjection.target
            : todoistTaskDropTargetAtPointer(
                taskShells.flatMap((shell) => {
                  const taskId = shell.dataset.taskShellId;
                  if (!taskId) return [];
                  const rect = shell.getBoundingClientRect();
                  return [{ center: rect.top + rect.height / 2, taskId }];
                }),
                pointer.clientY,
              );
          updateCalendarTaskDropProjection({
            group,
            items: todoistCandidates.eligible.map((event) => {
              const durationMinutes = calendarEventDurationMinutes(event);
              return {
                accent: getCalendarAccent(event.calendarColor),
                height: todoistEventRenderedHeight(durationMinutes, pixelsPerMinute),
                key: `${event.calendarId}-${event.id}`,
              };
            }),
            target,
          });
        } else {
          updateCalendarTaskDropProjection(null);
        }
        if (todoDropGroupRef.current !== pointedGroup) {
          todoDropGroupRef.current?.removeAttribute("data-calendar-drag-over");
          pointedGroup?.setAttribute("data-calendar-drag-over", "true");
          todoDropGroupRef.current = pointedGroup;
        }
        const dayDelta = clamp(
          Math.round(offsetX / drag.dayWidth),
          drag.minDayDelta,
          drag.maxDayDelta,
        );
        const minuteDelta = snapMinutes(offsetY / pixelsPerMinute);
        const snappedPositionChanged = dayDelta !== drag.dayDelta
          || minuteDelta !== drag.minuteDelta;
        drag.dayDelta = dayDelta;
        drag.minuteDelta = minuteDelta;
        setActiveEventDrag((current) => ({
          dayDelta,
          items: current?.items ?? drag.items,
          overTaskSidebar: isOverTodoTarget,
          minuteDelta,
          offsetX,
          offsetY,
        }));
        if (snappedPositionChanged) {
          const originals = new Map(drag.originals.map((event) => [event.id, event]));
          setEvents((current) =>
            current.map((event) => {
              const original = originals.get(event.id);
              return original
                ? moveEvent(original, drag.dayDelta, drag.minuteDelta)
                : event;
            }),
          );
        }
      }

      if (creationRef.current && gridRef.current) {
        const gridRect = gridRef.current.getBoundingClientRect();
        if (!creationRef.current.hasMoved) {
          const distance = Math.hypot(
            pointer.clientX - creationRef.current.startX,
            pointer.clientY - creationRef.current.startY,
          );
          if (distance < EVENT_CREATION_DRAG_THRESHOLD) return;
          creationRef.current.hasMoved = true;
          setCreationCalendarId(creationRef.current.calendarId);
          setCreationRange(creationRef.current.range);
        }
        if (!hasEventCreationDuration(
          pointer.clientY - creationRef.current.startY,
          pixelsPerMinute,
        )) {
          const anchorRange = eventCreationAnchorRange(
            creationRef.current.dayIndex,
            creationRef.current.anchorMinute,
          );
          creationRef.current.range = anchorRange;
          const calendar = calendarForStart(eventCreationDates(anchorRange, renderedDays).start);
          if (calendar) {
            creationRef.current.calendarId = calendar.id;
            setCreationCalendarId(calendar.id);
          }
          setCreationRange(anchorRange);
          return;
        }
        const range = eventCreationRange(
          creationRef.current,
          (pointer.clientY - gridRect.top) / pixelsPerMinute,
        );
        creationRef.current.range = range;
        const calendar = calendarForStart(eventCreationDates(range, renderedDays).start);
        if (calendar) {
          creationRef.current.calendarId = calendar.id;
          setCreationCalendarId(calendar.id);
        }
        setCreationRange(range);
      }

      if (marqueeRef.current && gridRef.current) {
        const gridRect = gridRef.current.getBoundingClientRect();
        const next = {
          ...marqueeRef.current,
          x2: clamp(pointer.clientX - gridRect.left, 0, gridRect.width),
          y2: clamp(pointer.clientY - gridRect.top, 0, gridHeight),
        };
        setMarquee({ x1: next.x1, x2: next.x2, y1: next.y1, y2: next.y2 });
        const left = Math.min(next.x1, next.x2);
        const right = Math.max(next.x1, next.x2);
        const top = Math.min(next.y1, next.y2);
        const bottom = Math.max(next.y1, next.y2);
        const eventElements = Array.from(
          gridRef.current.querySelectorAll<HTMLElement>("[data-marquee-event-id]"),
        );
        const hitRegions = eventElements.map<MarqueeHitRegion>((element, paintIndex) => {
          const eventRect = element.getBoundingClientRect();
          const layoutStack = Number(element.dataset.marqueeStack ?? 0);
          return {
            bottom: eventRect.bottom - gridRect.top,
            eventId: element.dataset.marqueeEventId ?? "",
            left: eventRect.left - gridRect.left,
            right: eventRect.right - gridRect.left,
            stackIndex: layoutStack * eventElements.length + paintIndex,
            top: eventRect.top - gridRect.top,
          };
        });
        const marqueeSelection = visibleEventIdsIntersectingRectangle(hitRegions, {
          bottom,
          left,
          right,
          top,
        });
        const selection = addMarqueeSelection(next.baseSelection, marqueeSelection);
        marqueeRef.current = { ...next, selection };
        setSelected(selection);
      }
    };

    const handlePointerUp = (pointer: PointerEvent) => {
      clearActionToastResourceHold("calendar-pointer");
      if (eventSelectionRef.current) {
        const { eventId } = eventSelectionRef.current;
        eventSelectionRef.current = null;
        setSelected((current) => {
          const next = new Set(current);
          if (next.has(eventId)) next.delete(eventId);
          else next.add(eventId);
          return next;
        });
      }
      const pendingEventClick = pendingEventClickRef.current;
      pendingEventClickRef.current = null;
      if (
        pendingEventClick
        && !isEventDragActivated(pendingEventClick, pointer)
      ) {
        setRightSidebarTab("events");
      }
      if (creationRef.current) {
        const creation = creationRef.current;
        creationRef.current = null;
        if (!isEventCreationAnchor(creation.range)) {
          setRightSidebarTab("events");
          const dates = eventCreationDates(creation.range, renderedDays);
          const calendarId = calendarForStart(dates.start)?.id ?? creation.calendarId;
          setCreationCalendarId(calendarId);
          setCreationDraft({
            calendarId,
            ...dates,
          });
        } else {
          setCreationRange(null);
          setCreationCalendarId(null);
        }
      }
      if (resizeRef.current) {
        const resize = resizeRef.current;
        resizeRef.current = null;
        const resized = resizeEvent(
          resize.original,
          resize.edge,
          resize.minuteDelta,
        );
        if (!eventTimesMatch(resized, resize.original)) {
          finishOperation();
          setEvents((current) =>
            current.map((event) =>
              event.id === resized.id ? resized : event,
            ),
          );
          const restoreInteractionOriginal = () =>
            setEvents((current) =>
              current.map((event) =>
                event.id === resize.original.id ? resize.original : event,
              ),
            );
          const resizeHoldScope = `event-resize:${resized.id}:${Date.now()}`;
          setActionToastResourceHold(resizeHoldScope, [resized.id]);
          void (async () => {
            try {
              const sendUpdates = await chooseGuestNotifications("update", [resized]);
              if (!sendUpdates) {
                restoreInteractionOriginal();
                return;
              }
              const [mutationOrigin] = rememberEventMutationOrigins([resize.original]);
              const restoreMutationOrigin = () =>
                setEvents((current) => current.map((event) =>
                  event.id === mutationOrigin.id ? { ...mutationOrigin, ...(event.provider === "google" ? { description: event.description } : {}) } : event,
                ));
              queueActionToast(`Resized ${resized.title}`, {
                resourceScoped: true,
                coalesceKey: eventChangeCoalesceKey([resized.id]),
                duration: toastDuration,
                onSettled: () => clearEventMutationOrigins([resized.id]),
                onUndo: restoreMutationOrigin,
                onSubmit: async (reportProgress) => {
                  const failedIds = await persistMovedEvents(
                    [resized],
                    reportProgress,
                    sendUpdates,
                    [mutationOrigin],
                  );
                  if (failedIds.length) throw new Error("Resize could not be saved");
                },
                onError: (error) => {
                  restoreMutationOrigin();
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Resize could not be saved",
                  );
                },
                resourceIds: [resized.id],
                submittingMessage: "Saving event duration…",
              });
            } finally {
              clearActionToastResourceHold(resizeHoldScope);
            }
          })();
        }
      }
      if (dragRef.current) {
        const drag = dragRef.current;
        dragRef.current = null;
        setActiveEventDrag(null);
        if (drag.hasDragged) finishOperation();
        const droppedOnTodoist = !drag.duplicateOnDrag
          && todoDropActiveRef.current
          && Math.hypot(pointer.clientX - drag.startX, pointer.clientY - drag.startY) >= CROSS_SERVICE_DRAG_THRESHOLD;
        const taskDropProjection = calendarTaskDropProjectionRef.current;
        clearTodoistDropFeedback();
        if (!drag.hasDragged) {
          if (!drag.duplicateOnDrag) {
            setSelected(new Set([drag.clickedEventId]));
            drag.clickedElement.focus({ preventScroll: true });
          }
        } else if (drag.duplicateOnDrag) {
          const copies = drag.originals.map((event) =>
            moveEvent(event, drag.dayDelta, drag.minuteDelta)
          );
          const copyIds = new Set(copies.map(({ id }) => id));
          const rollbackCopies = () => {
            setEvents((current) => current.filter(({ id }) => !copyIds.has(id)));
            setSelected(drag.previousSelection);
          };
          void (async () => {
            const confirmed = await confirmBulkAction({
              action: "create",
              count: copies.length,
            });
            if (!confirmed) {
              rollbackCopies();
              return;
            }
            const sendUpdates = await chooseGuestNotifications("create", copies);
            if (!sendUpdates) {
              rollbackCopies();
              return;
            }
            const pendingCreation: PendingEventCreation = {
              action: null,
              coalesceKey: eventCreationCoalesceKey(copyIds),
              eventIds: copyIds,
            };
            registerPendingEventCreation(pendingCreation);
            pendingCreation.action = queueActionToast(
              `Duplicated ${copies.length === 1 ? copies[0].title : `${copies.length} events`}`,
              {
                coalesceKey: pendingCreation.coalesceKey,
                createsResourceIds: copyIds,
                duration: toastDuration,
                onSettled: () => clearPendingEventCreation(pendingCreation),
                onUndo: () => {
                  clearPendingEventCreation(pendingCreation);
                  rollbackCopies();
                },
                onSubmit: async (reportProgress) => {
                  clearPendingEventCreation(pendingCreation);
                  const googleCopies = copies.filter(({ provider }) => provider === "google");
                  if (!googleCopies.length) return;
                  setSyncing(true);
                  try {
                    const { results } = await runMutationBatch(
                      googleCopies,
                      async (copy) => {
                        const created = await createGoogleEvent(
                          copy,
                          sendUpdatesForEvent(copy, sendUpdates),
                        );
                        if (!created.id) throw new Error("Google did not return an event ID");
                        return { copy, created };
                      },
                      (completed, total) =>
                        reportProgress(`Creating events… ${completed}/${total}`),
                    );
                    const failedIds = new Set<string>();
                    const htmlLinks = new Map<string, string | undefined>();
                    results.forEach((result, index) => {
                      const copy = googleCopies[index];
                      if (result.status === "fulfilled") {
                        htmlLinks.set(copy.id, result.value.created.htmlLink);
                      } else {
                        failedIds.add(copy.id);
                      }
                    });
                    setEvents((current) => current.flatMap((event) =>
                      failedIds.has(event.id)
                        ? []
                        : [{ ...event, htmlLink: htmlLinks.get(event.id) ?? event.htmlLink }]
                    ));
                    setSelected((current) => new Set(
                      [...current].filter((eventId) => !failedIds.has(eventId)),
                    ));
                    if (failedIds.size) {
                      throw new Error(
                        `${failedIds.size} ${failedIds.size === 1 ? "event" : "events"} could not be duplicated`,
                      );
                    }
                  } finally {
                    setSyncing(false);
                  }
                },
                resourceIds: copyIds,
                submittingMessage: "Creating duplicated event…",
              },
            );
          })();
        } else if (droppedOnTodoist) {
          setEvents((current) => restoreEventSnapshots(current, drag.originals));
          setRightSidebarTab("todos");
          const todoistCandidates = partitionCalendarEventsForTodoist(
            drag.originals,
            calendars,
          );
          if (todoistCandidates.eligible.length === 0) {
            toast.error("Events from the Todoist calendar can’t be added to Todoist");
          } else if (!todoistConnected) {
            toast.error("Connect Todoist in Settings before adding calendar events");
            setShowSettings(true);
          } else {
            const dropGroup = taskDropProjection?.group
              ?? document
                .elementFromPoint(pointer.clientX, pointer.clientY)
                ?.closest<HTMLElement>("[data-unplan-group]")
                ?.dataset.unplanGroup;
            void (async () => {
              const sendUpdates = await chooseGuestNotifications(
                "delete",
                todoistCandidates.eligible,
              );
              if (!sendUpdates) return;
              const pendingMoves = todoistCandidates.eligible.map((event) => {
                const input = todoistTaskInputFromCalendarEvent(event, {
                  group: dropGroup ?? "Ungrouped",
                });
                return { event, input };
              });
              const stagedTasks = stageTodoistTasks(
                pendingMoves.map(({ input }) => input),
                taskDropProjection?.target ?? undefined,
              );
              const stagedMoves = pendingMoves.map((move, index) => ({
                ...move,
                task: stagedTasks[index],
              }));
              const stagedTaskIds = stagedMoves.map(({ task }) => task.id);
              const optimisticEventIds = new Set(
                stagedMoves.map(({ event }) => event.id),
              );
              optimisticEventIds.forEach((eventId) => {
                pendingTodoistCalendarRemovalIdsRef.current.add(eventId);
              });
              console.debug("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:TO-SIDEBAR] registered optimistic removals", {
                eventIds: [...optimisticEventIds],
                taskIds: stagedTaskIds,
              });
              const deleted = stagedMoves.map(({ event }) => ({
                event, index: eventsRef.current.findIndex(({ id }) => id === event.id),
              }));
              const restoreEvents = (eventsToRestore = todoistCandidates.eligible) => {
                const ids = new Set(eventsToRestore.map(({ id }) => id));
                ids.forEach(id => pendingTodoistCalendarRemovalIdsRef.current.delete(id));
                setEvents(current => restoreDeletedEvents(current, deleted.filter(({ event }) => ids.has(event.id))));
              };
              setEvents((current) => current.filter(
                (event) => !optimisticEventIds.has(event.id),
              ));
              setSelected((current) => new Set(
                [...current].filter((eventId) => !optimisticEventIds.has(eventId)),
              ));
              if (todoistCandidates.blocked.length > 0) {
                toast.warning(
                  `Skipped ${todoistCandidates.blocked.length} ${todoistCandidates.blocked.length === 1 ? "event" : "events"} from the Todoist calendar`,
                );
              }
              const hasGoogleEvents = todoistCandidates.eligible.some(
                ({ provider }) => provider === "google",
              );
              queueActionToast(
                stagedMoves.length === 1
                  ? `Moved ${stagedMoves[0].event.title} to Event Storage`
                  : `Moved ${stagedMoves.length} events to Event Storage`,
                {
                  duration: toastDuration,
                  onUndo: () => {
                    console.debug("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:TO-SIDEBAR] rolling back via undo", {
                      eventIds: [...optimisticEventIds],
                    });
                    removeLocalTodoistTasks(stagedTaskIds);
                    restoreEvents();
                  },
                  onSubmit: async (reportProgress) => {
                    if (hasGoogleEvents) setSyncing(true);
                    try {
                      const transfer = createCalendarToTaskTransfer(stagedMoves, {
                        commitTask: commitStagedTodoistTask,
                        deleteEvent: event => deleteGoogleEvent(event, sendUpdatesForEvent(event, sendUpdates), "single"),
                        ...(taskDropProjection?.target ? { persistOrder: persistTodoistTaskOrder } : {}),
                      });
                      const result = await transfer.commit(reportProgress);
                      const failed = result.items.filter(item => item.phase === "create-failed");
                      removeLocalTodoistTasks(failed.map(({ move }) => move.task.id));
                      restoreEvents(result.items.filter(item => item.phase !== "complete").map(({ move }) => move.event));
                      return calendarToTaskOutcome(result);
                    } finally { if (hasGoogleEvents) setSyncing(false); }
                  },
                  resourceIds: [...optimisticEventIds, ...stagedTaskIds],
                  onError: (error) => {
                    if (hasGoogleEvents) setSyncing(false);
                    console.error("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:TO-SIDEBAR] transaction rolled back", {
                      error: error instanceof Error ? error.message : String(error),
                      eventIds: [...optimisticEventIds],
                    });
                    removeLocalTodoistTasks(stagedTaskIds);
                    restoreEvents();
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Event could not be moved to Todoist",
                    );
                  },
                  submittingMessage: "Creating Todoist task…",
                },
              );
            })().catch((error) => {
              setSyncing(false);
              toast.error(error instanceof Error ? error.message : "Event could not be moved to Todoist");
            });
          }
        } else if (drag.dayDelta || drag.minuteDelta) {
          const moved = drag.originals.map((event) =>
            moveEvent(event, drag.dayDelta, drag.minuteDelta),
          );
          const movedIds = moved.map(({ id }) => id);
          const moveHoldScope = `event-move:${moved.map(({ id }) => id).join("|")}:${Date.now()}`;
          setActionToastResourceHold(moveHoldScope, moved.map(({ id }) => id));
          void (async () => {
            try {
              const restoreInteractionOriginals = () =>
                setEvents((current) => restoreEventSnapshots(current, drag.originals));
              const confirmed = await confirmBulkAction({
                action: "move",
                count: moved.length,
              });
              if (!confirmed) {
                restoreInteractionOriginals();
                return;
              }
              const sendUpdates = await chooseGuestNotifications("update", moved);
              if (!sendUpdates) {
                restoreInteractionOriginals();
                return;
              }

              const mutationOrigins = rememberEventMutationOrigins(drag.originals);
              const restoreIds = (ids: Set<string>) => {
                const originals = mutationOrigins.filter((event) => ids.has(event.id));
                setEvents((current) => restoreEventSnapshots(current, originals));
              };
              const movedMap = new Map(moved.map((event) => [event.id, event]));
              setEvents((current) => current.map((event) => movedMap.get(event.id) ?? event));
              queueActionToast(
                `Moved ${moved.length === 1 ? moved[0].title : `${moved.length} events`}`,
                {
                  resourceScoped: true,
                  coalesceKey: eventChangeCoalesceKey(movedIds),
                  duration: toastDuration,
                  onSettled: () => clearEventMutationOrigins(movedIds),
                  onUndo: ids => restoreIds(new Set(ids)),
                  onSubmit: async (reportProgress, ids) => {
                    const failedIds = await persistMovedEvents(
                      moved.filter(event => ids.has(event.id)),
                      reportProgress,
                      sendUpdates,
                      mutationOrigins,
                    );
                    if (!failedIds.length) return;
                    restoreIds(new Set(failedIds));
                    throw new Error(
                      `${failedIds.length} ${failedIds.length === 1 ? "event" : "events"} could not be moved`,
                    );
                  },
                  onError: (error) => {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Move could not be saved",
                    );
                  },
                  resourceIds: moved.map(({ id }) => id),
                  submittingMessage: "Saving event move…",
                },
              );
            } finally {
              clearActionToastResourceHold(moveHoldScope);
            }
          })();
        }
      }
      if (marqueeRef.current) {
        if (marqueeRef.current.selection.size > 0) {
          setRightSidebarTab("events");
        }
        marqueeRef.current = null;
        setMarquee(null);
      }
    };

    const handlePointerCancel = () => {
      clearActionToastResourceHold("calendar-pointer");
      pendingEventClickRef.current = null;
      clearTodoistDropFeedback();
      if (creationRef.current) {
        creationRef.current = null;
        setCreationRange(null);
        setCreationCalendarId(null);
      }
      if (marqueeRef.current) {
        setSelected(marqueeRef.current.baseSelection);
        marqueeRef.current = null;
        setMarquee(null);
      }
      const resize = resizeRef.current;
      if (resize) {
        resizeRef.current = null;
        setEvents((current) => current.map((event) =>
          event.id === resize.original.id ? resize.original : event,
        ));
      }
      const drag = dragRef.current;
      if (drag) {
        dragRef.current = null;
        setActiveEventDrag(null);
        if (drag.duplicateOnDrag && drag.copiesCreated) {
          const copyIds = new Set(drag.ids);
          setEvents((current) => current.filter(({ id }) => !copyIds.has(id)));
          setSelected(drag.previousSelection);
        } else {
          setEvents((current) => restoreEventSnapshots(current, drag.originals));
        }
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
      clearTodoistDropFeedback();
      clearActionToastResourceHold("calendar-pointer");
    };
  }, [calendarForStart, calendars, chooseGuestNotifications, clearEventMutationOrigins, clearPendingEventCreation, clearTodoistDropFeedback, commitStagedTodoistTask, confirmBulkAction, finishOperation, gridHeight, persistMovedEvents, persistTodoistTaskOrder, pixelsPerMinute, registerPendingEventCreation, rememberEventMutationOrigins, removeLocalTodoistTasks, renderStart, renderedDayCount, renderedDays, stageTodoistTasks, toastDuration, todoistConnected, updateCalendarTaskDropProjection]);

  const beginEventDrag = (pointer: React.PointerEvent, event: CalendarEvent) => {
    if (pointer.button !== 0) return;
    if (
      showVisibleEventFinder
      && visibleEventFindMatchKeys.has(calendarEventKey(event.calendarId, event.id))
    ) {
      pointer.preventDefault();
      pointer.stopPropagation();
      previewVisibleEventFromPointer(event);
      return;
    }
    if (showVisibleEventFinder) setShowVisibleEventFinder(false);
    // Event blocks are buttons for keyboard access, but pointer selection and
    // dragging should not leave a hidden button focus ring behind. Otherwise
    // Escape clears selection and the next modifier key makes that ring appear
    // as though the event was selected again.
    pointer.preventDefault();
    pointer.stopPropagation();
    pendingEventClickRef.current = {
      startX: pointer.clientX,
      startY: pointer.clientY,
    };
    eventNavigationHistoryRef.current.length = 0;
    dismissCreationDraft();
    selectionAnchorRef.current = calendarEventKey(event.calendarId, event.id);
    const duplicateOnDrag = pointer.metaKey && !pointer.shiftKey && !pointer.ctrlKey;
    if (pointer.shiftKey || pointer.metaKey || pointer.ctrlKey) {
      eventSelectionRef.current = {
        eventId: event.id,
        startX: pointer.clientX,
        startY: pointer.clientY,
      };
      if (!duplicateOnDrag) return;
    }
    const ids = duplicateOnDrag
      ? [event.id]
      : selected.has(event.id) ? [...selected] : [event.id];
    setActionToastResourceHold("calendar-pointer", ids);
    const originals = eventsRef.current.filter((item) => ids.includes(item.id));
    const originalDayIndexes = originals.flatMap((item) => {
      const segments = eventSegmentGeometries(
        item,
        renderStart,
        renderedDayCount,
        pixelsPerMinute,
      );
      return segments.length > 0
        ? segments.map((segment) => segment.dayIndex)
        : [eventGeometry(item, renderStart, pixelsPerMinute).dayIndex];
    });
    const gridWidth = gridRef.current?.getBoundingClientRect().width ?? 700;
    const originalsByKey = new Map(
      originals.map((original) => [
        calendarEventKey(original.calendarId, original.id),
        original,
      ]),
    );
    const overlayItems = Array.from(frontendDocument.querySelectorAll<HTMLElement>(
      ".calendar-event[data-event-key], .all-day-event[data-event-key]",
    )).flatMap((element) => {
      const original = originalsByKey.get(element.dataset.eventKey ?? "");
      if (!original) return [];
      const rect = element.getBoundingClientRect();
      const isAllDay = element.classList.contains("all-day-event");
      return [{
        event: original,
        height: rect.height,
        isAllDay,
        // Embedded hosts contain fixed layers, so viewport bounds must be
        // translated into the panel's coordinate space before dragging.
        ...panelCoordinates(rect.left, rect.top),
        visualDensity: isAllDay ? "title" : eventVisualDensity(rect.height),
        width: rect.width,
      } satisfies DragOverlayItem];
    });
    dragRef.current = {
      clickedElement: pointer.currentTarget as HTMLElement,
      clickedEventId: event.id,
      copiesCreated: false,
      duplicateOnDrag,
      hasDragged: false,
      ids,
      items: overlayItems,
      originals,
      previousSelection: new Set(selected),
      startX: pointer.clientX,
      startY: pointer.clientY,
      dayWidth: gridWidth / renderedDayCount,
      dayDelta: 0,
      minDayDelta: -Math.min(...originalDayIndexes),
      maxDayDelta: renderedDayCount - 1 - Math.max(...originalDayIndexes),
      minuteDelta: 0,
    };
  };

  const beginEventResize = (
    pointer: React.PointerEvent,
    event: CalendarEvent,
    edge: "start" | "end",
  ) => {
    if (pointer.button !== 0) return;
    pointer.preventDefault();
    pointer.stopPropagation();
    dismissCreationDraft();
    selectionAnchorRef.current = calendarEventKey(event.calendarId, event.id);
    if (!selected.has(event.id)) setSelected(new Set([event.id]));
    setActionToastResourceHold("calendar-pointer", [event.id]);
    resizeRef.current = {
      edge,
      minuteDelta: 0,
      original: event,
      startY: pointer.clientY,
    };
  };

  const beginGridInteraction = (pointer: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.button !== 0 || !gridRef.current) return;
    pointer.preventDefault();
    const rect = gridRef.current.getBoundingClientRect();
    if (!pointer.shiftKey && !pointer.metaKey && !pointer.ctrlKey) {
      if (!defaultCalendar) {
        toast.error("No writable calendar is available");
        return;
      }
      const point = eventCreationPoint(
        pointer.clientX - rect.left,
        (pointer.clientY - rect.top) / pixelsPerMinute,
        rect.width,
        renderedDayCount,
      );
      const session: ActiveEventCreation = {
        anchorMinute: point.minute,
        calendarId: calendarForStart(eventCreationDates(
          eventCreationAnchorRange(point.dayIndex, point.minute), renderedDays,
        ).start)!.id,
        dayIndex: point.dayIndex,
        hasMoved: false,
        range: eventCreationAnchorRange(point.dayIndex, point.minute),
        startX: pointer.clientX,
        startY: pointer.clientY,
      };
      dismissCreationDraft();
      creationRef.current = session;
      clearEventSelection();
      return;
    }
    if (!pointer.shiftKey) return;
    const point = {
      baseSelection: new Set(selected),
      selection: new Set(selected),
      x1: pointer.clientX - rect.left,
      y1: pointer.clientY - rect.top,
      x2: pointer.clientX - rect.left,
      y2: pointer.clientY - rect.top,
    };
    marqueeRef.current = point;
    setMarquee(point);
  };

  const duplicateEvents = React.useCallback(async (
    source: CalendarEvent[],
    options: { revealCopy?: boolean } = {},
  ) => {
    if (!source.length) return;
    const confirmed = await confirmBulkAction({ action: "create", count: source.length });
    if (!confirmed) return;
    const sendUpdates = await chooseGuestNotifications("create", source);
    if (!sendUpdates) return;
    const nonce = Date.now();
    const previousSelection = new Set(selected);
    const copies = source.map((event, index) => {
      const providerEventId = event.provider === "google"
        ? createGoogleCompatibleEventId()
        : undefined;
      return {
        ...event,
        id: providerEventId ? `${event.calendarId}:${providerEventId}` : `copy-${nonce}-${index}`,
        providerEventId,
        createdAt: new Date(nonce + index).toISOString(),
      };
    });
    const copyIds = new Set(copies.map((event) => event.id));
    if (copies.length === 1 && activeSelectionSurface === "calendar") {
      const eventKey = calendarEventKey(copies[0].calendarId, copies[0].id);
      selectionAnchorRef.current = eventKey;
      pendingRenderedEventFocusRef.current = {
        eventId: copies[0].id,
        eventKey,
      };
      if (options.revealCopy) {
        pendingRenderedEventScrollRef.current = {
          edge: null,
          eventId: copies[0].id,
          eventKey,
        };
        const copyStart = parseISO(copies[0].start);
        if (!renderedDays.some((day) => isSameDay(day, copyStart))) {
          setWeekStart(calendarViewStart(copyStart));
        }
      }
    }
    setEvents((current) => [...current, ...copies]);
    setSelected(new Set(copyIds));

    const pendingCreation: PendingEventCreation = {
      action: null,
      coalesceKey: eventCreationCoalesceKey(copyIds),
      eventIds: copyIds,
    };
    registerPendingEventCreation(pendingCreation);
    pendingCreation.action = queueActionToast(
      `Duplicated ${copies.length === 1 ? source[0].title : `${copies.length} events`}`,
      {
        coalesceKey: pendingCreation.coalesceKey,
        createsResourceIds: copyIds,
        duration: toastDuration,
        onSettled: () => clearPendingEventCreation(pendingCreation),
        onUndo: () => {
          clearPendingEventCreation(pendingCreation);
          setEvents((current) =>
            current.filter((event) => !copyIds.has(event.id)),
          );
          setSelected((current) => {
            const next = new Set(
              [...current].filter((eventId) => !copyIds.has(eventId)),
            );
            if (next.size === 0) {
              previousSelection.forEach((eventId) => next.add(eventId));
            }
            return next;
          });
        },
        onSubmit: async (reportProgress) => {
          clearPendingEventCreation(pendingCreation);
          const googleCopies = copies.filter(
            (copy) => copy.provider === "google",
          );
          if (!googleCopies.length) return;
          setSyncing(true);
          try {
            const { results } = await runMutationBatch(
              googleCopies,
              async (copy) => {
                const created = await createGoogleEvent(
                  copy,
                  sendUpdatesForEvent(copy, sendUpdates),
                );
                if (!created.id) {
                  throw new Error("Google did not return an event ID");
                }
                return { copy, created };
              },
              (completed, total) => reportProgress(`Creating events… ${completed}/${total}`),
            );
            const replacements = new Map<
              string,
              { htmlLink?: string; providerEventId: string }
            >();
            const failedIds = new Set<string>();
            results.forEach((result, index) => {
              const copy = googleCopies[index];
              if (result.status === "fulfilled") {
                replacements.set(copy.id, {
                  htmlLink: result.value.created.htmlLink,
                  providerEventId: result.value.created.id!,
                });
              } else {
                failedIds.add(copy.id);
              }
            });
            setEvents((current) =>
              current.flatMap((event) => {
                if (failedIds.has(event.id)) return [];
                const replacement = replacements.get(event.id);
                return replacement ? [{ ...event, ...replacement }] : [event];
              }),
            );
            setSelected((current) => {
              const next = new Set(current);
              failedIds.forEach((eventId) => next.delete(eventId));
              replacements.forEach((replacement, eventId) => {
                if (next.delete(eventId)) next.add(eventId);
              });
              return next;
            });
            if (failedIds.size > 0) {
              throw new Error(
                `${failedIds.size} ${failedIds.size === 1 ? "event" : "events"} could not be duplicated`,
              );
            }
          } finally {
            setSyncing(false);
          }
        },
        resourceIds: copyIds,
        submittingMessage: "Creating duplicated events…",
      },
    );
  }, [activeSelectionSurface, calendarViewStart, chooseGuestNotifications, clearPendingEventCreation, confirmBulkAction, registerPendingEventCreation, renderedDays, selected, toastDuration]);

  const deleteEvents = React.useCallback(async (
    source: CalendarEvent[],
    requestedScope?: RecurringDeleteScope,
  ) => {
    if (!source.length) return;
    const requestedIds = new Set(source.map(({ id }) => id));
    const renderedBeforeDeletion = renderedCalendarEventElements();
    const focusedEventElement = document.activeElement instanceof Element
      ? document.activeElement.closest<HTMLElement>("[data-event-key]")
      : null;
    const requestedElements = renderedBeforeDeletion.filter((element) =>
      requestedIds.has(element.dataset.calendarEventId ?? "")
    );
    const deletionAnchorElement = focusedEventElement
      && requestedIds.has(focusedEventElement.dataset.calendarEventId ?? "")
      ? focusedEventElement
      : requestedElements.find((element) =>
        element.dataset.eventKey === selectionAnchorRef.current
      ) ?? requestedElements[0] ?? null;
    const deletionAnchor = deletionAnchorElement
      ? eventNavigationRectForElement(deletionAnchorElement)
      : null;
    const deletedAnchorEventId = deletionAnchorElement?.dataset.calendarEventId ?? null;
    const deletedAnchorEventKey = deletionAnchorElement?.dataset.eventKey ?? null;

    const focusNearestRemainingEvent = (removedIds: ReadonlySet<string>) => {
      const nearestEventKey = deletionAnchor
        ? findEventAfterRemovalKey(
            deletionAnchor,
            renderedBeforeDeletion
              .filter((element) =>
                !removedIds.has(element.dataset.calendarEventId ?? "")
              )
              .map(eventNavigationRectForElement),
          )
        : null;
      const nearestElement = nearestEventKey
        ? renderedBeforeDeletion.find((element) =>
            element.dataset.eventKey === nearestEventKey
          )
        : null;
      const nearestEventId = nearestElement?.dataset.calendarEventId;
      if (nearestEventKey && nearestEventId) {
        pendingRenderedEventFocusRef.current = {
          eventId: nearestEventId,
          eventKey: nearestEventKey,
        };
        selectionAnchorRef.current = nearestEventKey;
        eventNavigationHistoryRef.current.length = 0;
        setSelected(new Set([nearestEventId]));
        return;
      }

      setSelected(new Set());
      window.requestAnimationFrame(() => {
        frontendDocument.querySelector<HTMLElement>(".calendar-workspace")
          ?.focus({ preventScroll: true });
      });
    };

    const cancelledCreationIds = cancelPendingEventCreations(requestedIds);
    if (cancelledCreationIds.size) {
      setEvents((current) => current.filter(({ id }) => !cancelledCreationIds.has(id)));
      setSelected((current) => new Set(
        [...current].filter((eventId) => !cancelledCreationIds.has(eventId)),
      ));
    }
    const durableSource = source.filter(({ id }) => !cancelledCreationIds.has(id));
    if (!durableSource.length) {
      focusNearestRemainingEvent(cancelledCreationIds);
      return;
    }

    const confirmed = await confirmBulkAction({ action: "delete", count: durableSource.length });
    if (!confirmed) return;
    const deleteScope = requestedScope ?? await chooseRecurringDeleteScope(durableSource);
    if (!deleteScope) return;
    const sendUpdates = await chooseGuestNotifications("delete", durableSource);
    if (!sendUpdates) return;
    const deletionPlan = buildEventDeletionPlan(
      eventsRef.current,
      durableSource,
      deleteScope,
    );
    const ids = deletionPlan.removedIds;
    const removedIds = new Set([...cancelledCreationIds, ...ids]);
    const previousSelection = new Set(
      [...selected].filter((eventId) => !cancelledCreationIds.has(eventId)),
    );
    const deleted = eventsRef.current.flatMap((event, index) =>
      ids.has(event.id) ? [{ event, index }] : [],
    );
    if (!deleted.length) return;

    setEvents((current) => current.filter((event) => !ids.has(event.id)));
    focusNearestRemainingEvent(removedIds);

    queueActionToast(
      deleteScope === "following" && durableSource.length === 1 && durableSource[0].recurringEventId
        ? `Deleted ${durableSource[0].title} and following events`
        : `Deleted ${deleted.length === 1 ? deleted[0].event.title : `${deleted.length} events`}`,
      {
        duration: toastDuration,
        onUndo: () => {
          setEvents((current) => restoreDeletedEvents(current, deleted));
          setSelected(previousSelection);
          if (
            deletedAnchorEventId
            && deletedAnchorEventKey
            && previousSelection.has(deletedAnchorEventId)
          ) {
            pendingRenderedEventFocusRef.current = {
              eventId: deletedAnchorEventId,
              eventKey: deletedAnchorEventKey,
            };
            selectionAnchorRef.current = deletedAnchorEventKey;
          }
        },
        onSubmit: async (reportProgress) => {
          const googleOperations = deletionPlan.operations.filter(
            ({ event }) => event.provider === "google",
          );
          if (!googleOperations.length) return;

          setSyncing(true);
          try {
            const { results } = await runMutationBatch(
              googleOperations,
              ({ event }) => deleteGoogleEvent(
                event,
                sendUpdatesForEvent(event, sendUpdates),
                deleteScope === "following" && event.recurringEventId
                  ? "following"
                  : "single",
              ),
              (completed, total) => reportProgress(`Deleting events… ${completed}/${total}`),
            );
            const failedIds = new Set(
              results.flatMap((result, index) =>
                result.status === "rejected"
                  ? googleOperations[index].affectedIds
                  : [],
              ),
            );
            if (!failedIds.size) return;

            const failed = deleted.filter(({ event }) => failedIds.has(event.id));
            setEvents((current) => restoreDeletedEvents(current, failed));
            setSelected((current) => {
              const next = new Set(current);
              durableSource.forEach((event) => {
                if (failedIds.has(event.id)) next.add(event.id);
              });
              return next;
            });
            throw new Error(
              `${failedIds.size} ${failedIds.size === 1 ? "event" : "events"} could not be deleted`,
            );
          } finally {
            setSyncing(false);
          }
        },
        onError: (error) => {
          toast.error(
            error instanceof Error ? error.message : "Deletion could not be saved",
          );
        },
        submittingMessage: "Deleting events…",
      },
    );
  }, [cancelPendingEventCreations, chooseGuestNotifications, chooseRecurringDeleteScope, confirmBulkAction, selected, toastDuration]);

  const deleteTodoistTasks = React.useCallback(async (source: TodoistTask[], onRestore?: TaskTriageRestore) => {
    if (!source.length) return false;
    const confirmed = await confirmBulkAction({
      action: "delete",
      count: source.length,
      subject: "tasks",
      threshold: TASK_DELETE_CONFIRMATION_THRESHOLD,
    });
    if (!confirmed) return false;

    const taskIds = new Set(source.map((task) => task.id));
    const deleted = todoistTasks.flatMap((task, index) =>
      taskIds.has(task.id) ? [{ task, index }] : [],
    );
    if (!deleted.length) return false;

    const restoreTasks = (snapshots: typeof deleted) => {
      snapshots
        .slice()
        .sort((first, second) => first.index - second.index)
        .forEach(({ task, index }) => insertLocalTodoistTaskAt(task, index));
    };
    removeLocalTodoistTasks(taskIds);
    const removed = deleted.map(({ task }) => task);
    const settle = taskList?.onDeletePending?.(removed, taskGroupParents);

    queueActionToast(
      `Deleted ${source.length === 1 ? todoistTaskDisplayTitle(source[0].content) : `${source.length} tasks`}`,
      {
        duration: toastDuration,
        onUndo: () => {
          restoreTasks(deleted);
          settle?.(removed);
          onRestore?.("undo");
        },
        onSubmit: async (reportProgress) => {
          const { failed } = await runMutationBatch(
            source,
            (task) => deleteTodoistTask(task.id),
            (completed, total) => reportProgress(`Deleting tasks… ${completed}/${total}`),
          );
          settle?.(failed.map(({ item }) => item));
          if (!failed.length) return;

          const failedIds = new Set(failed.map(({ item }) => item.id));
          restoreTasks(deleted.filter(({ task }) => failedIds.has(task.id)));
          onRestore?.("failure");
          throw new Error(
            `${failed.length} ${failed.length === 1 ? "task" : "tasks"} could not be deleted`,
          );
        },
        onError: (error) => {
          toast.error(error instanceof Error ? error.message : "Task deletion could not be saved");
        },
        resourceIds: source.map(({ id }) => id),
        submittingMessage: "Deleting tasks…",
      },
    );
    return true;
  }, [confirmBulkAction, deleteTodoistTask, insertLocalTodoistTaskAt, removeLocalTodoistTasks, taskGroupParents, taskList, toastDuration, todoistTasks]);

  const copySelection = React.useCallback(() => {
    const source = eventsRef.current.filter((event) => selected.has(event.id));
    if (!source.length) return;
    clipboardRef.current = source.map((event) => ({ ...event }));
    toast(`Copied ${source.length === 1 ? source[0].title : `${source.length} events`}`);
  }, [selected]);

  const renderedEventElements = React.useCallback(
    () => renderedCalendarEventElements(),
    [],
  );

  const focusRenderedEvent = React.useCallback((
    eventKey: string,
    scrollIntoView = true,
  ) => {
    const element = renderedEventElements().find(
      (candidate) => candidate.dataset.eventKey === eventKey,
    );
    if (!element) return false;
    element.focus({ preventScroll: true });
    if (scrollIntoView) {
      element.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }
    return true;
  }, [renderedEventElements]);

  const focusEventAfterEditing = React.useCallback((event: CalendarEvent) => {
    window.requestAnimationFrame(() => {
      // A picker can change the calendar during this same key event. Resolve
      // the rendered identity after React commits instead of using its old key.
      const element = renderedEventElements().find(
        (candidate) => candidate.dataset.calendarEventId === event.id,
      );
      const eventKey = element?.dataset.eventKey;
      if (eventKey) focusRenderedEvent(eventKey, false);
      else console.debug("[BUG:EVENT-EDIT-FOCUS] Edited event is not rendered", {
        eventId: event.id,
        calendarId: event.calendarId,
      });
    });
  }, [focusRenderedEvent, renderedEventElements]);

  const viewportEventCandidates = React.useCallback(() => {
    const scrollContainer = scrollRef.current;
    if (!scrollContainer) return [];
    const viewport = scrollContainer.getBoundingClientRect();
    const timedViewportTop = Math.max(
      viewport.top,
      frontendDocument.querySelector<HTMLElement>(".all-day-row")
        ?.getBoundingClientRect().bottom ?? viewport.top,
    );
    const eventsByKey = new Map(eventsRef.current.map((event) => [
      calendarEventKey(event.calendarId, event.id),
      event,
    ]));
    const candidates = new Map<string, CalendarEvent>();
    renderedEventElements().forEach((element) => {
      const eventKey = element.dataset.eventKey;
      if (!eventKey || candidates.has(eventKey)) return;
      const rect = element.getBoundingClientRect();
      const visibleTop = element.classList.contains("all-day-event")
        ? viewport.top
        : timedViewportTop;
      if (!intersectsCalendarViewport(rect, viewport, visibleTop)) return;
      const event = eventsByKey.get(eventKey);
      if (event) candidates.set(eventKey, event);
    });
    return [...candidates.values()];
  }, [renderedEventElements]);

  const cancelVisibleEventFinder = React.useCallback(() => {
    setShowVisibleEventFinder(false);
    clearEventSelection();
  }, [clearEventSelection]);

  const commitVisibleEventFinderSelection = React.useCallback((event: CalendarEvent) => {
    const eventKey = calendarEventKey(event.calendarId, event.id);
    navigateToVisibleEvent(event);
    setShowVisibleEventFinder(false);
    window.requestAnimationFrame(() => focusRenderedEvent(eventKey, false));
  }, [focusRenderedEvent, navigateToVisibleEvent]);

  React.useLayoutEffect(() => {
    const pending = pendingRenderedEventScrollRef.current;
    if (!pending || !events.some(({ id }) => id === pending.eventId)) return;
    const matchingElements = renderedEventElements().filter(
      (candidate) => candidate.dataset.eventKey === pending.eventKey,
    );
    const element = pending.edge
      ? matchingElements.find((candidate) => pending.edge === "end"
        ? candidate.dataset.eventSegmentEnd === "true"
        : candidate.dataset.eventSegmentStart === "true")
      : matchingElements[0];
    if (!element) return;
    if (pending.edge) {
      const minute = Number(pending.edge === "end"
        ? element.dataset.eventEndMinute
        : element.dataset.eventStartMinute);
      const scrollContainer = scrollRef.current;
      if (!scrollContainer || !Number.isFinite(minute)) return;
      scrollContainer.scrollTo({
        behavior: "auto",
        top: calendarScrollTopForMinute({
          currentScrollTop: scrollContainer.scrollTop,
          minute,
          pixelsPerMinute,
          viewportHeight: scrollContainer.clientHeight,
        }),
      });
      pendingRenderedEventScrollRef.current = null;
      return;
    }
    element.scrollIntoView({
      behavior: "auto",
      block: "nearest",
      inline: "nearest",
    });
    pendingRenderedEventScrollRef.current = null;
  }, [events, pixelsPerMinute, renderedEventElements, weekStart]);

  React.useLayoutEffect(() => {
    const pending = pendingRenderedEventFocusRef.current;
    if (!pending || !events.some(({ id }) => id === pending.eventId)) return;
    if (!focusRenderedEvent(pending.eventKey, false)) return;
    pendingRenderedEventFocusRef.current = null;
  }, [events, focusRenderedEvent]);

  React.useEffect(() => {
    let restoreFrame: number | null = null;

    const eventElementFromTarget = (target: EventTarget | null) =>
      target instanceof Element
        ? target.closest<HTMLElement>(".calendar-event, .all-day-event")
        : null;

    const rememberDeactivatedEventFocus = () => {
      const element = eventElementFromTarget(document.activeElement);
      const eventId = element?.dataset.calendarEventId;
      const eventKey = element?.dataset.eventKey;
      deactivatedEventFocusRef.current = eventId
        && eventKey
        && selectedRef.current.has(eventId)
        ? { eventId, eventKey }
        : null;
    };

    const restoreDeactivatedEventFocus = () => {
      if (restoreFrame !== null) window.cancelAnimationFrame(restoreFrame);
      restoreFrame = window.requestAnimationFrame(() => {
        restoreFrame = null;
        const remembered = deactivatedEventFocusRef.current;
        if (!remembered || !document.hasFocus()) return;

        const activeElement = document.activeElement;
        const activeEvent = eventElementFromTarget(activeElement);
        if (activeEvent?.dataset.eventKey === remembered.eventKey) return;
        if (activeElement !== document.body && activeElement !== document.documentElement) {
          deactivatedEventFocusRef.current = null;
          return;
        }

        focusRenderedEvent(remembered.eventKey, false);
      });
    };

    const abandonRememberedFocus = (event: Event) => {
      const remembered = deactivatedEventFocusRef.current;
      if (!remembered || !document.hasFocus()) return;
      const targetEvent = eventElementFromTarget(event.target);
      if (targetEvent?.dataset.eventKey === remembered.eventKey) return;
      deactivatedEventFocusRef.current = null;
    };

    window.addEventListener("blur", rememberDeactivatedEventFocus);
    window.addEventListener("focus", restoreDeactivatedEventFocus);
    document.addEventListener("focusin", abandonRememberedFocus, true);
    document.addEventListener("pointerdown", abandonRememberedFocus, true);
    return () => {
      if (restoreFrame !== null) window.cancelAnimationFrame(restoreFrame);
      window.removeEventListener("blur", rememberDeactivatedEventFocus);
      window.removeEventListener("focus", restoreDeactivatedEventFocus);
      document.removeEventListener("focusin", abandonRememberedFocus, true);
      document.removeEventListener("pointerdown", abandonRememberedFocus, true);
    };
  }, [focusRenderedEvent]);

  const focusCalendarTarget = React.useCallback((rememberedEventKey: string | null) => {
    const elements = renderedEventElements();
    const currentTime = new Date();
    const renderedKeys = elements.flatMap((element) =>
      element.dataset.eventKey ? [element.dataset.eventKey] : []
    );
    const rememberedKey = resolveCalendarFocusTargetKey(
      rememberedEventKey,
      renderedKeys,
      null,
    );
    const focusTarget = (targetKey: string) => {
      const target = elements.find((element) => element.dataset.eventKey === targetKey);
      if (!target?.dataset.calendarEventId || !focusRenderedEvent(targetKey)) return false;
      selectionAnchorRef.current = targetKey;
      setSelected(new Set([target.dataset.calendarEventId]));
      return true;
    };
    if (rememberedKey && focusTarget(rememberedKey)) return true;

    const presentDayIndex = differenceInCalendarDays(startOfDay(currentTime), renderStart);
    const eventTimePoints = elements.flatMap((element) => {
        const dayIndex = Number(element.dataset.eventDayIndex);
        const endMinute = Number(element.dataset.eventEndMinute);
        const eventKey = element.dataset.eventKey;
        const startMinute = Number(element.dataset.eventStartMinute);
        return eventKey
          && Number.isFinite(dayIndex)
          && Number.isFinite(endMinute)
          && Number.isFinite(startMinute)
          ? [{ dayIndex, endMinute, eventKey, startMinute }]
          : [];
      });
    const fallbackKey = findRenderedEventClosestToPresent(
      eventTimePoints,
      presentDayIndex,
      currentTime.getHours() * 60 + currentTime.getMinutes(),
      renderedDayCount,
    );
    if (fallbackKey && focusTarget(fallbackKey)) return true;

    if (presentDayIndex < 0 || presentDayIndex >= renderedDayCount) {
      pendingPresentNavigationRef.current = {
        direction: navigationDirection(startOfDay(currentTime), startOfDay(weekStart)),
      };
      selectionAnchorRef.current = null;
      eventNavigationHistoryRef.current.length = 0;
      setSelected(new Set());
      setWeekStart(startOfDay(currentTime));
      return true;
    }
    const calendar = frontendDocument.querySelector<HTMLElement>(".calendar-workspace");
    if (!calendar) return false;
    const scrollContainer = scrollRef.current;
    if (scrollContainer) {
      scrollContainer.scrollTop = Math.max(
        0,
        12 * 60 * pixelsPerMinute - scrollContainer.clientHeight / 2,
      );
    }
    calendar.focus({ preventScroll: true });
    return true;
  }, [focusRenderedEvent, pixelsPerMinute, renderStart, renderedDayCount, renderedEventElements, weekStart]);

  React.useLayoutEffect(() => {
    const pending = pendingPresentNavigationRef.current;
    if (!pending) return;
    const currentTime = new Date();
    const presentDayIndex = differenceInCalendarDays(startOfDay(currentTime), renderStart);
    if (presentDayIndex < 0 || presentDayIndex >= renderedDayCount) return;

    const frame = window.requestAnimationFrame(() => {
      const elements = renderedEventElements();
      const targetKey = findEventClosestToTime(
        elements.flatMap((element) => {
          const dayIndex = Number(element.dataset.eventDayIndex);
          const endMinute = Number(element.dataset.eventEndMinute);
          const eventKey = element.dataset.eventKey;
          const startMinute = Number(element.dataset.eventStartMinute);
          return eventKey
            && Number.isFinite(dayIndex)
            && Number.isFinite(endMinute)
            && Number.isFinite(startMinute)
            ? [{ dayIndex, endMinute, eventKey, startMinute }]
            : [];
        }),
        presentDayIndex,
        currentTime.getHours() * 60 + currentTime.getMinutes(),
      );
      pendingPresentNavigationRef.current = null;
      const target = targetKey
        ? elements.find((element) => element.dataset.eventKey === targetKey)
        : null;
      if (targetKey && target?.dataset.calendarEventId) {
        selectionAnchorRef.current = targetKey;
        setSelected(new Set([target.dataset.calendarEventId]));
        target.focus({ preventScroll: true });
        animateDateNavigation(pending.direction, target);
        return;
      }

      const calendar = frontendDocument.querySelector<HTMLElement>(".calendar-workspace");
      calendar?.focus({ preventScroll: true });
      const scrollContainer = scrollRef.current;
      const presentTop = (currentTime.getHours() * 60 + currentTime.getMinutes())
        * pixelsPerMinute - (scrollContainer?.clientHeight ?? 0) / 2;
      animateCalendarPosition(pending.direction, presentTop);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [animateCalendarPosition, animateDateNavigation, pixelsPerMinute, renderStart, renderedDayCount, renderedEventElements]);
  const {
    focusCalendar: focusCalendarSurface,
    focusSidebar: focusSidebarSurface,
    rememberScheduledTask,
  } = useCalendarSidebarFocus(focusCalendarTarget);

  React.useLayoutEffect(() => {
    if (rightSidebarTab !== "todos" || !pendingSidebarFocusRef.current) return;
    pendingSidebarFocusRef.current = false;
    focusSidebarSurface();
  }, [focusSidebarSurface, rightSidebarTab]);

  const navigateBetweenEvents = React.useCallback((
    direction: EventNavigationDirection,
    origin: EventTarget | null,
    extendSelection = false,
    smoothScroll = true,
  ) => {
    const elements = renderedEventElements();
    const originElement = origin instanceof Element
      ? origin.closest<HTMLElement>(".calendar-event, .all-day-event")
      : null;
    const anchorKey = resolveEventNavigationAnchorKey(
      selectionAnchorRef.current,
      originElement?.dataset.eventKey ?? null,
      elements.flatMap((element) =>
        element.dataset.eventKey ? [element.dataset.eventKey] : []
      ),
    );
    const anchorElement = elements.find(
      (element) => element.dataset.eventKey === anchorKey,
    );
    if (!anchorElement || !anchorKey) return false;
    const anchorEventId = anchorElement.dataset.calendarEventId;
    const anchorRect = eventNavigationRectForElement(anchorElement);
    const history = eventNavigationHistoryRef.current;
    const backtrackKey = findEventNavigationBacktrackKey(
      history,
      anchorKey,
      direction,
    );
    let nextKey = backtrackKey;
    let nextElement = nextKey
      ? elements.find((element) => element.dataset.eventKey === nextKey)
      : undefined;
    if (
      nextElement
      && backtrackKey
      && (direction === "left" || direction === "right")
    ) {
      if (!isHorizontalEventNavigationCandidate(
        anchorRect,
        eventNavigationRectForElement(nextElement),
        direction,
      )) {
        history.length = 0;
        nextKey = null;
        nextElement = undefined;
      }
    }
    if (!nextElement) {
      if (history.at(-1)?.toEventKey !== anchorKey) history.length = 0;
      nextKey = findDirectionalEventKey(
        anchorRect,
        elements.map(eventNavigationRectForElement),
        direction,
      );
      nextElement = nextKey
        ? elements.find((element) => element.dataset.eventKey === nextKey)
        : undefined;
    }
    if (!nextKey) {
      if (!extendSelection || !anchorEventId) return false;
      setSelected(navigateListSelection(selected, anchorEventId, anchorEventId, true));
      return true;
    }
    const nextEventId = nextElement?.dataset.calendarEventId;
    if (!nextElement || !nextEventId) return false;

    if (backtrackKey === nextKey) {
      history.pop();
    } else {
      history.push({
        direction,
        fromEventKey: anchorKey,
        toEventKey: nextKey,
      });
    }

    selectionAnchorRef.current = nextKey;
    dismissCreationDraft();
    setSelected(navigateListSelection(
      selected, anchorEventId ?? nextEventId, nextEventId, extendSelection,
    ));
    nextElement.focus({ preventScroll: true });
    nextElement.scrollIntoView({
      behavior: smoothScroll ? "smooth" : "auto",
      block: "nearest",
      inline: "nearest",
    });
    return true;
  }, [dismissCreationDraft, navigateListSelection, renderedEventElements, selected]);

  const eventNavigationRepeat = useKeyboardRepeat({
    delayMs: EVENT_NAVIGATION_REPEAT_DELAY_MS,
    intervalMs: EVENT_NAVIGATION_REPEAT_INTERVAL_MS,
    onRepeat: ({ direction, extendSelection }: {
      direction: EventNavigationDirection;
      extendSelection: boolean;
    }) => navigateBetweenEvents(
      direction,
      document.activeElement,
      extendSelection,
      false,
    ),
  });

  // Pending action toasts get first refusal on their shortcuts. If there is no
  // matching action, native editor/browser behavior remains untouched.
  React.useEffect(() => {
    const handleToastShortcut = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      if (
        modifier
        && !event.shiftKey
        && !event.altKey
        && event.key.toLowerCase() === "g"
      ) {
        event.preventDefault();
        openDateCommand();
        return;
      }
      if (
        modifier &&
        !event.shiftKey &&
        !event.altKey &&
        event.key === "Enter" &&
        !isEditableTarget(event.target) &&
        !(event.target instanceof Element && event.target.closest(".event-creation-form"))
      ) {
        const submittedKeyboardMove = submitKeyboardMoveRef.current?.() ?? false;
        const submittedPendingToasts = triggerToastSubmit();
        const submitted = submittedKeyboardMove || submittedPendingToasts;
        if (submitted) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
      }
      if (
        modifier &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === "z" &&
        triggerToastUndo()
      ) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (
        modifier
        && !event.altKey
        && event.key.toLowerCase() === "z"
        && !hasPendingActionToast()
        && !isEditableTarget(event.target)
      ) {
        const traveled = travelCalendarPosition(
          event.shiftKey ? "redo" : "undo",
        );
        if (traveled) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      if (
        modifier
        && !event.shiftKey
        && !event.altKey
        && event.key.toLowerCase() === "y"
        && !hasPendingActionToast()
        && !isEditableTarget(event.target)
      ) {
        if (travelCalendarPosition("redo")) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      if (isSettingsShortcut({
        altKey: event.altKey,
        code: event.code,
        ctrlKey: event.ctrlKey,
        key: event.key,
        metaKey: event.metaKey,
        repeat: event.repeat,
        shiftKey: event.shiftKey,
      })) {
        event.preventDefault();
        event.stopPropagation();
        setShowDateCommandDialog(false);
        setEventSearchOpen(false);
        setShowVisibleEventFinder(false);
        setShowShortcuts(false);
        setShowSettings(true);
      }
    };
    addScopedKeyListener(document, handleToastShortcut, true);
    return () =>
      removeScopedKeyListener(document, handleToastShortcut, true);
  }, [openDateCommand, setEventSearchOpen, travelCalendarPosition]);

  React.useEffect(() => {
    const clearTextSelectionOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") clearDocumentTextSelection();
    };
    addScopedKeyListener(window, clearTextSelectionOnEscape, true);
    return () =>
      removeScopedKeyListener(window, clearTextSelectionOnEscape, true);
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && cancelActiveInteraction()) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.key === "Escape" && showVisibleEventFinder) {
        event.preventDefault();
        cancelVisibleEventFinder();
        return;
      }
      if (event.key === "Escape" && showDateCommandDialog) {
        event.preventDefault();
        closeDateCommand();
        return;
      }
      if (event.key === "Escape" && (showEventSearch || showShortcuts || showSettings)) {
        event.preventDefault();
        setEventSearchOpen(false);
        setShowShortcuts(false);
        setShowSettings(false);
        return;
      }
      if (event.key === "Escape" && creationDraft) {
        event.preventDefault();
        dismissCreationDraft();
        return;
      }
      if (event.key === "Escape" && cancelSelectedPendingEventCreation()) {
        event.preventDefault();
        event.stopPropagation();
        focusCalendarSurface();
        return;
      }
      if (
        event.key === "Escape"
        && activeSelectionSurface === "calendar"
        && selected.size > 1
        && !frontendDocument.querySelector(".modal-backdrop")
      ) {
        const cursor = eventsRef.current.find(item =>
          calendarEventKey(item.calendarId, item.id) === selectionAnchorRef.current
        ) ?? eventsRef.current.find(item => selected.has(item.id));
        if (cursor) {
          event.preventDefault();
          event.stopPropagation();
          const cursorKey = calendarEventKey(cursor.calendarId, cursor.id);
          selectionAnchorRef.current = cursorKey;
          setSelected(new Set([cursor.id]));
          setEventDetailsPreview(null);
          setRightSidebarTab("todos");
          focusRenderedEvent(cursorKey, false);
          return;
        }
      }
      if (
        event.key === "Escape"
        && selected.size
        && rightSidebarTab === "events"
        && !frontendDocument.querySelector(".modal-backdrop")
      ) {
        event.preventDefault();
        event.stopPropagation();
        setRightSidebarTab("todos");
        focusCalendarSurface();
        return;
      }
      const modifier = event.metaKey || event.ctrlKey;
      if (isLeftSidebarToggleShortcut({
        altKey: event.altKey,
        code: event.code,
        ctrlKey: event.ctrlKey,
        key: event.key,
        metaKey: event.metaKey,
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
        repeat: event.repeat,
        shiftKey: event.shiftKey,
      })) {
        event.preventDefault();
        setSidebarOpen((open) => !open);
        return;
      }
      if (
        modifier
        && !event.shiftKey
        && !event.altKey
        && event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        openEventSearch();
        return;
      }
      if (
        modifier
        && !event.shiftKey
        && !event.altKey
        && event.key.toLowerCase() === "f"
      ) {
        event.preventDefault();
        openVisibleEventFinder();
        return;
      }
      if (
        modifier
        && !event.shiftKey
        && !event.altKey
        && (event.key === "ArrowDown" || event.key === "ArrowRight")
        && !frontendDocument.querySelector(".modal-backdrop")
      ) {
        event.preventDefault();
        if (event.key === "ArrowDown") {
          focusCalendarSurface();
        } else if (rightSidebarTab === "todos") {
          focusSidebarSurface();
        } else {
          pendingSidebarFocusRef.current = true;
          setRightSidebarTab("todos");
        }
        return;
      }
      if (isEventTitleFocusShortcut({
        activeCalendar: activeSelectionSurface === "calendar",
        altKey: event.altKey,
        calendarEventFocused: event.target instanceof Element
          && Boolean(event.target.closest(".calendar-workspace [data-event-key]")),
        focusIsNeutral: event.target === document.body || (event.target instanceof Element && Boolean(frontendHost().rootSelector && event.target.matches(frontendHost().rootSelector!))),
        key: event.key,
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
        modifier,
        selectedCount: selected.size,
        shiftKey: event.shiftKey,
      })) {
        event.preventDefault();
        event.stopPropagation();
        setSelectedEventTitleFocusMode("caret-end");
        setRightSidebarTab("events");
        return;
      }
      if (
        event.key === "Tab"
        && !modifier
        && !event.altKey
        && selected.size
        && !frontendDocument.querySelector(".modal-backdrop")
        && event.target instanceof Element
      ) {
        if (!event.shiftKey && event.target.closest(".calendar-workspace")) {
          event.preventDefault();
          event.stopPropagation();
          focusSidebarSurface();
          return;
        }
        if (event.shiftKey && event.target.closest(".right-sidebar")) {
          event.preventDefault();
          event.stopPropagation();
          focusCalendarSurface();
          return;
        }
      }
      if (isEditableTarget(event.target)) return;
      const direction = selectionHistoryDirection(event);
      if (direction && !creationDraft && !showVisibleEventFinder &&
          !frontendDocument.querySelector(".modal-backdrop")) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) travelEventSelection(direction);
        return;
      }
      if (modifier && event.shiftKey && event.altKey === (frontendHost().timelineHistory?.altKey === false) && (event.code === "KeyP" || event.key.toLowerCase() === "p")
        && (activeSelectionSurface === "calendar" || rightSidebarTab === "events")
        && selected.size && !frontendDocument.querySelector(".modal-backdrop")) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) {
          const selection = eventsRef.current.filter(({ id }) => selected.has(id));
          if (selection.length) setFolderSelection(selection);
        }
        return;
      }
      const creationMode = eventCreationShortcutMode(event);
      const requestedTaskTriageMode = taskTriageShortcutMode({
        altKey: event.altKey,
        extractedTaskCount: extractedTasks.length,
        key: event.key,
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
        modifier,
        normalTaskCount: ungroupedTodoistTasks.length,
        repeat: event.repeat,
        shiftKey: event.shiftKey,
      });
      if (activeSelectionSurface === "calendar" && isEventCalendarPickerShortcut({
        altKey: event.altKey,
        key: event.key,
        modifier,
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
        repeat: event.repeat,
        selectedCount: selected.size,
        shiftKey: event.shiftKey,
      })) {
        event.preventDefault();
        setOpenSelectedEventCalendarPicker(true);
        setRightSidebarTab("events");
      } else if (isEventColorPickerShortcut({
        altKey: event.altKey,
        key: event.key,
        modifier,
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
        repeat: event.repeat,
        selectedCount: selected.size,
        shiftKey: event.shiftKey,
      })) {
        event.preventDefault();
        setSelectedEventColorPickerFocusRequested(true);
        setRightSidebarTab("events");
      } else if (
        event.altKey
        && !modifier
        && event.shiftKey
        && (event.key === "ArrowLeft" || event.key === "ArrowRight")
      ) {
        event.preventDefault();
        navigateDays(event.key === "ArrowLeft" ? -1 : 1);
      } else if (
        event.altKey
        && !modifier
        && (event.key === "ArrowUp" || event.key === "ArrowDown")
      ) {
        event.preventDefault();
      } else if (requestedTaskTriageMode) {
        event.preventDefault();
        startTaskTriage(requestedTaskTriageMode);
      } else if (
        modifier
        && !event.altKey
        && !event.shiftKey
        && !event.repeat
        && (event.key.toLowerCase() === "n" || event.code === "KeyN")
        && !frontendDocument.querySelector(".modal-backdrop")
      ) {
        event.preventDefault();
        setShowNewTimeEntry(true);
      } else if (
        creationMode
        && !frontendDocument.querySelector(".modal-backdrop")
      ) {
        if (createKeyboardEvent(creationMode)) {
          event.preventDefault();
        }
      } else if (isPastEventDuplicateShortcut({
        activeCalendar: activeSelectionSurface === "calendar",
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        editable: isEditableTarget(event.target),
        key: event.key,
        metaKey: event.metaKey,
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
        repeat: event.repeat,
        selectedCount: selected.size,
        shiftKey: event.shiftKey,
      })) {
        const source = eventsRef.current.find((item) => selected.has(item.id));
        const retimed = source
          ? retimePastEventToLatestQuarterHour(source, new Date())
          : null;
        if (retimed) {
          event.preventDefault();
          void duplicateEvents([retimed], { revealCopy: true });
        }
      } else if (
        activeSelectionSurface === "calendar"
        && !modifier
        && !event.altKey
        && ["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp"].includes(event.key)
      ) {
        if (event.repeat) {
          if (eventNavigationRepeat.isActive(event.key) || selected.size > 0) {
            event.preventDefault();
          }
          return;
        }
        const direction = event.key.slice(5).toLowerCase() as EventNavigationDirection;
        const extendSelection = event.shiftKey;
        const navigated = navigateBetweenEvents(
          direction,
          event.target,
          extendSelection,
        );
        if (navigated) {
          eventNavigationRepeat.start(
            event.key,
            { direction, extendSelection },
            direction === "down" || direction === "up"
              ? EVENT_NAVIGATION_VERTICAL_REPEAT_INTERVAL_MS
              : EVENT_NAVIGATION_REPEAT_INTERVAL_MS,
          );
        }
        if (shouldConsumeEventNavigationKey({
          activeCalendar: activeSelectionSurface === "calendar",
          navigated,
          selectedCount: selected.size,
        })) event.preventDefault();
      } else if (modifier && event.key.toLowerCase() === "d") {
        event.preventDefault();
        void duplicateEvents(eventsRef.current.filter((item) => selected.has(item.id)));
      } else if (modifier && event.key.toLowerCase() === "c" && selected.size) {
        event.preventDefault();
        copySelection();
      } else if (modifier && event.key.toLowerCase() === "v" && clipboardRef.current.length) {
        event.preventDefault();
        void duplicateEvents(clipboardRef.current);
      } else if (
        modifier &&
        !event.shiftKey &&
        !event.altKey &&
        !event.repeat &&
        (event.key === "Delete" || event.key === "Backspace") &&
        selected.size
      ) {
        event.preventDefault();
        void deleteEvents(
          eventsRef.current.filter((item) => selected.has(item.id)),
          "single",
        );
      } else if (
        !modifier &&
        !event.repeat &&
        (event.key === "Delete" || event.key === "Backspace") &&
        selected.size
      ) {
        event.preventDefault();
        void deleteEvents(eventsRef.current.filter((item) => selected.has(item.id)));
      } else if (!modifier && /^[1-9]$/.test(event.key)) {
        event.preventDefault();
        changeDayCount(Number(event.key));
      } else if (
        !modifier
        && !event.altKey
        && !event.shiftKey
        && !event.repeat
        && event.key.toLowerCase() === "r"
        && google.connected
        && !refreshing
        && !frontendDocument.querySelector(".modal-backdrop")
      ) {
        event.preventDefault();
        requestCalendarRefresh();
      } else if (!modifier && event.key.toLowerCase() === "t") {
        setWeekStart(calendarViewStart(new Date()));
      } else if (!modifier && event.key.toLowerCase() === "j") {
        navigateDays(dayCount);
      } else if (!modifier && event.key.toLowerCase() === "k") {
        navigateDays(-dayCount);
      } else if (event.key === "?") {
        setShowShortcuts(true);
      } else if (event.key === "Escape") {
        clearEventSelection();
      }
    };
    addScopedKeyListener(window, handleKeyDown);
    return () => removeScopedKeyListener(window, handleKeyDown);
  }, [activeSelectionSurface, calendarViewStart, cancelActiveInteraction, cancelSelectedPendingEventCreation, cancelVisibleEventFinder, changeDayCount, clearEventSelection, closeDateCommand, copySelection, createKeyboardEvent, creationDraft, dayCount, deleteEvents, dismissCreationDraft, duplicateEvents, eventNavigationRepeat, extractedTasks.length, focusCalendarSurface, focusRenderedEvent, focusSidebarSurface, google.connected, navigateBetweenEvents, navigateDays, openDateCommand, openEventSearch, openVisibleEventFinder, requestCalendarRefresh, rightSidebarTab, selected, setEventSearchOpen, showDateCommandDialog, showEventSearch, showSettings, showShortcuts, showVisibleEventFinder, refreshing, startTaskTriage, travelEventSelection, ungroupedTodoistTasks.length]);

  const toggleCalendar = (calendarId: string) => {
    const calendar = calendars.find((candidate) => candidate.id === calendarId);
    if (!calendar) return;
    const wasSelected = visibleRef.current.has(calendarId);
    const selected = !wasSelected;
    const nextVisible = new Set(visibleRef.current);
    if (selected) nextVisible.add(calendarId);
    else nextVisible.delete(calendarId);
    visibleRef.current = nextVisible;
    setVisibleCalendars(nextVisible);
    setCalendars((current) => current.map((candidate) =>
      candidate.id === calendarId ? { ...candidate, selected } : candidate,
    ));

    if (calendar.provider !== "google") return;
    const version = (calendarSelectionVersionRef.current.get(calendarId) ?? 0) + 1;
    calendarSelectionVersionRef.current.set(calendarId, version);
    void updateGoogleCalendarSelection(calendarId, selected).catch((error) => {
      if (calendarSelectionVersionRef.current.get(calendarId) !== version) return;
      const restored = new Set(visibleRef.current);
      if (wasSelected) restored.add(calendarId);
      else restored.delete(calendarId);
      visibleRef.current = restored;
      setVisibleCalendars(restored);
      setCalendars((current) => current.map((candidate) =>
        candidate.id === calendarId
          ? { ...candidate, selected: wasSelected }
          : candidate,
      ));
      toast.error(error instanceof Error ? error.message : "Calendar visibility could not be saved");
    });
  };

  const disconnectGoogle = (accountId: string) => {
    const previousGoogle = google;
    const previousCalendars = calendars;
    const previousEvents = events;
    const previousVisibleCalendars = new Set(visibleCalendars);
    const previousSelection = new Set(selected);
    const remainingAccounts = google.accounts.filter((account) => account.id !== accountId);
    const removedCalendarIds = new Set(
      calendars.filter((calendar) => calendar.accountId === accountId).map((calendar) => calendar.id),
    );
    const hasRemainingAccount = remainingAccounts.some((account) => account.status === "active");
    setGoogle({ ...google, accounts: remainingAccounts, connected: hasRemainingAccount });
    setCalendars(hasRemainingAccount
      ? calendars.filter((calendar) => calendar.accountId !== accountId)
      : demoCalendars);
    setVisibleCalendars(hasRemainingAccount
      ? new Set([...visibleCalendars].filter((calendarId) => !removedCalendarIds.has(calendarId)))
      : new Set(demoCalendars.map((calendar) => calendar.id)));
    setEvents(hasRemainingAccount
      ? events.filter((event) => !removedCalendarIds.has(event.calendarId))
      : makeDemoEvents());
    setSelected(new Set());

    const restoreConnection = () => {
      setGoogle(previousGoogle);
      setCalendars(previousCalendars);
      setEvents(previousEvents);
      setVisibleCalendars(previousVisibleCalendars);
      setSelected(previousSelection);
    };
    queueActionToast("Google account disconnected", {
      duration: toastDuration,
      onUndo: restoreConnection,
      onSubmit: async () => {
        await removeGoogleAccount(accountId);
        if (!readGoogleAccounts().length) router.refresh();
      },
      onError: (error) => {
        restoreConnection();
        toast.error(
          error instanceof Error
            ? error.message
            : "Google account could not be disconnected",
        );
      },
      submittingMessage: "Disconnecting Google account…",
    });
  };

  const createEvent = (
    title: string,
    calendarId: string,
    requestedDraft: EventCreationDraft | null = creationDraft,
    options: { focusTitle?: boolean; scrollIntoView?: boolean } = {},
  ) => {
    if (!requestedDraft) return;
    const calendar = writableCalendars.find((candidate) => candidate.id === calendarId);
    if (!calendar) {
      toast.error("That calendar is not available for new events");
      return;
    }

    const providerEventId = calendar.provider === "google"
      ? createGoogleCompatibleEventId()
      : undefined;
    const temporaryId = providerEventId
      ? `${calendar.id}:${providerEventId}`
      : `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const createdEvent: CalendarEvent = {
      id: temporaryId,
      providerEventId,
      calendarId: calendar.id,
      title,
      start: requestedDraft.start.toISOString(),
      end: requestedDraft.end.toISOString(),
      allDay: requestedDraft.allDay || undefined,
      createdAt: new Date().toISOString(),
      calendarColor: calendar.backgroundColor,
      color: calendar.backgroundColor,
      textColor: calendar.foregroundColor,
      provider: calendar.provider,
    };
    const rememberCreatedTitle = (event: CalendarEvent) => rememberRecentEventTitle(event);
    const removeTemporaryEvent = () => {
      setEvents((current) => current.filter((event) => event.id !== temporaryId));
      setSelected((current) => {
        const next = new Set(current);
        next.delete(temporaryId);
        return next;
      });
    };

    const eventKey = calendarEventKey(createdEvent.calendarId, createdEvent.id);
    selectionAnchorRef.current = eventKey;
    if (options.scrollIntoView) {
      pendingRenderedEventScrollRef.current = {
        edge: null,
        eventId: createdEvent.id,
        eventKey,
      };
    }
    if (options.focusTitle) {
      setSelectedEventTitleFocusMode("select-all");
      setRightSidebarTab("events");
    } else {
      pendingRenderedEventFocusRef.current = {
        eventId: createdEvent.id,
        eventKey,
      };
    }
    setEvents((current) => [...current, createdEvent]);
    setVisibleCalendars((current) => new Set(current).add(calendar.id));
    setSelected(new Set([temporaryId]));
    if (!renderedDays.some((day) => isSameDay(day, requestedDraft.start))) {
      setWeekStart(calendarViewStart(requestedDraft.start));
    }
    dismissCreationDraft();

    const pendingCreation: PendingEventCreation = {
      action: null,
      coalesceKey: eventCreationCoalesceKey([temporaryId]),
      eventIds: new Set([temporaryId]),
    };
    registerPendingEventCreation(pendingCreation);
    pendingCreation.action = queueActionToast(`Created ${title}`, {
      coalesceKey: pendingCreation.coalesceKey,
      createsResourceIds: [temporaryId],
      duration: toastDuration,
      onSettled: () => clearPendingEventCreation(pendingCreation),
      onUndo: () => {
        clearPendingEventCreation(pendingCreation);
        removeTemporaryEvent();
      },
      onSubmit: async () => {
        clearPendingEventCreation(pendingCreation);
        if (createdEvent.provider !== "google") {
          rememberCreatedTitle(createdEvent);
          return;
        }
        setSyncing(true);
        try {
          const result = await createGoogleEvent(createdEvent);
          if (!result.id) throw new Error("Google did not return an event ID");
          setEvents((current) => current.map((event) =>
            event.id === temporaryId
              ? { ...event, providerEventId: result.id!, htmlLink: result.htmlLink }
              : event,
          ));
          rememberCreatedTitle(createdEvent);
        } finally {
          setSyncing(false);
        }
      },
      onError: (error) => {
        clearPendingEventCreation(pendingCreation);
        removeTemporaryEvent();
        toast.error(error instanceof Error ? error.message : "Event could not be created");
      },
      resourceIds: [temporaryId],
      submittingMessage: "Creating event…",
    });
  };

  React.useLayoutEffect(() => {
    createEventRef.current = createEvent;
  });

  const scheduleTodoistTasks = React.useCallback((
    taskDrafts: Array<{ draft: EventCreationDraft; task: TodoistTask }>,
    onRestore?: TaskTriageRestore,
  ) => {
    if (!taskDrafts.length) return;
    const nonce = Date.now();
    const moves = taskDrafts.map(({ draft, task }, index) => {
      const taskDetails = calendarEventDetailsFromTodoistContent(task.content);
      const calendar = writableCalendars.find(({ id }) => id === taskDetails.calendarId)
        ?? defaultTaskCalendar;
      if (!calendar) throw new Error("No writable calendar is available");
      const providerEventId = calendar.provider === "google"
        ? createGoogleCompatibleEventId()
        : undefined;
      const temporaryId = providerEventId
        ? `${calendar.id}:${providerEventId}`
        : `todoist-${task.id}-${nonce}-${index}`;
      const event: CalendarEvent = {
        id: temporaryId,
        providerEventId,
        calendarId: calendar.id,
        title: taskDetails.title || task.content,
        description: task.description,
        start: draft.start.toISOString(),
        end: draft.end.toISOString(),
        createdAt: new Date(nonce + index).toISOString(),
        calendarColor: calendar.backgroundColor,
        color: calendar.backgroundColor,
        textColor: calendar.foregroundColor,
        provider: calendar.provider,
      };
      return { calendar, event, task };
    });
    const eventIds = new Set(moves.map(({ event }) => event.id));
    const removeOptimisticEvents = (ids = eventIds) => {
      ids.forEach((eventId) => pendingTodoistCalendarEventsRef.current.delete(eventId));
      setEvents((current) => current.filter((event) => !ids.has(event.id)));
      setSelected((current) => {
        return new Set([...current].filter((eventId) => !ids.has(eventId)));
      });
    };
    const restoreTodoistTasks = (tasks: TodoistTask[]) => {
      tasks.toReversed().forEach((task) => {
        if (isExtractedTodoistTask(task, extractionProject?.id)) restoreExtractedTask(task);
        else replaceLocalTodoistTask(task);
      });
    };

    const pendingGoogleEvents = moves
      .map(({ event }) => event)
      .filter(({ provider }) => provider === "google");
    pendingGoogleEvents.forEach((event) => {
      pendingTodoistCalendarEventsRef.current.set(event.id, event);
    });
    console.debug("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:DROP] registered optimistic events", {
      eventIds: moves.map(({ event }) => event.id),
      googleEventIds: pendingGoogleEvents.map(({ id }) => id),
      taskIds: moves.map(({ task }) => task.id),
    });
    setEvents((current) => [...current, ...moves.map(({ event }) => event)]);
    setVisibleCalendars((current) => new Set([
      ...current,
      ...moves.map(({ calendar }) => calendar.id),
    ]));
    setActiveSelectionSurface("calendar");
    setSelected(eventIds);
    moves.forEach(({ task }) => {
      if (isExtractedTodoistTask(task, extractionProject?.id)) optimisticallyRemoveExtractedTask(task.id);
    });
    removeLocalTodoistTasks(moves.map(({ task }) => task.id));

    queueActionToast(
      moves.length === 1
        ? `Scheduled ${moves[0].event.title}`
        : `Scheduled ${moves.length} tasks`,
      {
        createsResourceIds: eventIds,
        duration: toastDuration,
        onUndo: () => {
          console.debug("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:DROP] rolling back via undo", {
            eventIds: [...eventIds],
          });
          removeOptimisticEvents();
          restoreTodoistTasks(moves.map(({ task }) => task));
          onRestore?.("undo");
        },
        onSubmit: async (reportProgress) => {
          const hasGoogleEvents = moves.some(({ event }) => event.provider === "google");
          if (hasGoogleEvents) setSyncing(true);
          reportProgress(
            moves.length === 1 ? "Creating calendar event…" : "Creating calendar events…",
          );
          const creationOutcomes = await Promise.allSettled(moves.map(async (move) => {
            if (move.event.provider !== "google") return { ...move, htmlLink: undefined };
            const result = await createGoogleEvent(move.event);
            if (!result.id) throw new Error("Google did not return an event ID");
            return { ...move, htmlLink: result.htmlLink };
          }));
          if (hasGoogleEvents) setSyncing(false);

          const failedMoves = creationOutcomes.flatMap((outcome, index) =>
            outcome.status === "rejected" ? [moves[index]] : [],
          );
          if (failedMoves.length) {
            console.warn("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:DROP] provider creation failed", {
              eventIds: failedMoves.map(({ event }) => event.id),
            });
            removeOptimisticEvents(new Set(failedMoves.map(({ event }) => event.id)));
            restoreTodoistTasks(failedMoves.map(({ task }) => task));
            onRestore?.("failure");
            toast.error(
              `${failedMoves.length} ${failedMoves.length === 1 ? "task" : "tasks"} could not be scheduled`,
            );
          }

          const createdMoves = creationOutcomes.flatMap((outcome) =>
            outcome.status === "fulfilled" ? [outcome.value] : [],
          );
          const createdById = new Map(createdMoves.map((move) => [move.event.id, move]));
          createdMoves.forEach(({ event, htmlLink }) => {
            const pending = pendingTodoistCalendarEventsRef.current.get(event.id);
            if (pending) {
              pendingTodoistCalendarEventsRef.current.set(event.id, { ...pending, htmlLink });
            }
          });
          console.debug("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:DROP] provider creation committed", {
            eventIds: createdMoves.map(({ event }) => event.id),
          });
          setEvents((current) => current.map((event) => {
            const created = createdById.get(event.id);
            return created ? { ...event, htmlLink: created.htmlLink } : event;
          }));

          reportProgress(
            createdMoves.length === 1
              ? "Completing Todoist task…"
              : "Completing Todoist tasks…",
          );
          const completionOutcomes = await Promise.allSettled(
            createdMoves.map(({ task }) => isExtractedTodoistTask(task, extractionProject?.id)
              ? completeExtractedTask(task.id) : completeTodoistTask(task.id)),
          );
          const completionFailures = completionOutcomes.flatMap((outcome, index) =>
            outcome.status === "rejected" ? [createdMoves[index].task] : [],
          );
          if (completionFailures.length) {
            restoreTodoistTasks(completionFailures);
            toast.warning(
              `${completionFailures.length} ${completionFailures.length === 1 ? "Todoist task is" : "Todoist tasks are"} still open`,
            );
          }
        },
        onError: (error) => {
          setSyncing(false);
          console.error("[BUG:TODOIST-CALENDAR-DROP] [CALENDAR:DROP] transaction rolled back", {
            error: error instanceof Error ? error.message : String(error),
            eventIds: [...eventIds],
          });
          removeOptimisticEvents();
          restoreTodoistTasks(moves.map(({ task }) => task));
          onRestore?.("failure");
          toast.error(
            error instanceof Error
              ? error.message
              : "Todoist task could not be scheduled",
          );
        },
        resourceIds: moves.map(({ task }) => task.id),
        submittingMessage: moves.length === 1
          ? "Creating calendar event…"
          : "Creating calendar events…",
      });
    return moves;
  }, [completeTodoistTask, completeExtractedTask, extractionProject?.id, optimisticallyRemoveExtractedTask, restoreExtractedTask, defaultTaskCalendar, removeLocalTodoistTasks, replaceLocalTodoistTask, toastDuration, writableCalendars]);

  const scheduleTodoistTaskAtPresent = React.useCallback((task: TodoistTask, onRestore?: TaskTriageRestore) => {
    const present = latestQuarterHour(new Date());
    const details = calendarEventDetailsFromTodoistContent(task.content);
    const durationMinutes = details.durationMinutes ?? 30;
    const start = nextAvailableEventStart(
      eventsRef.current,
      present,
      durationMinutes,
    );
    const moves = scheduleTodoistTasks([{
      draft: {
        calendarId: details.calendarId ?? defaultTaskCalendar?.id ?? "",
        end: new Date(start.getTime() + durationMinutes * 60_000),
        start,
      },
      task,
    }], onRestore);
    const scheduled = moves?.[0]?.event;
    if (!scheduled) throw new Error("Task could not be scheduled");
    return scheduled;
  }, [defaultTaskCalendar?.id, scheduleTodoistTasks]);

  const dropTodoistTaskOnCalendar = React.useCallback((dropEvent: React.DragEvent<HTMLDivElement>) => {
    dropEvent.preventDefault();
    setTodoistCalendarDropPoint(null);
    if (!gridRef.current) return;
    try {
      const multiPayload = dropEvent.dataTransfer.getData(TODOIST_MULTI_DRAG_TYPE);
      const tasks = (multiPayload
        ? JSON.parse(multiPayload)
        : [JSON.parse(dropEvent.dataTransfer.getData(TODOIST_DRAG_TYPE))]) as TodoistTask[];
      const uniqueTasks = tasks.filter((task, index) =>
        Boolean(task?.id && task.content)
        && tasks.findIndex((candidate) => candidate.id === task.id) === index,
      );
      if (!uniqueTasks.length) throw new Error("That Todoist task is unavailable");
      const rect = gridRef.current.getBoundingClientRect();
      const point = eventCreationPoint(
        dropEvent.clientX - rect.left,
        (dropEvent.clientY - rect.top) / pixelsPerMinute,
        rect.width,
        renderedDayCount,
      );
      const firstDraft = eventCreationDates({
        dayIndex: point.dayIndex,
        startMinute: point.minute,
        endMinute: point.minute + 30,
      }, renderedDays);
      let nextStart = firstDraft.start;
      const taskDrafts = uniqueTasks.map((task) => {
        const taskDetails = calendarEventDetailsFromTodoistContent(task.content);
        const durationMinutes = taskDetails.durationMinutes ?? 30;
        const draft = {
          calendarId: taskDetails.calendarId ?? defaultTaskCalendar?.id ?? "",
          start: nextStart,
          end: new Date(nextStart.getTime() + durationMinutes * 60_000),
        };
        nextStart = draft.end;
        return { draft, task };
      });
      scheduleTodoistTasks(taskDrafts);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Todoist task could not be scheduled");
    }
  }, [defaultTaskCalendar, pixelsPerMinute, renderedDayCount, renderedDays, scheduleTodoistTasks]);

  const moveCalendarEventsToTaskFolder = React.useCallback(async (
    requestedEvents: CalendarEvent[],
    keyboardAnchorKey: string | null,
    group = "Ungrouped",
  ) => {
    const destination = group === "Ungrouped" ? "Triage" : todoistGroupDisplayName(group);
    const candidates = partitionCalendarEventsForTodoist(requestedEvents, calendars);
    if (!candidates.eligible.length) {
      toast.error(`Events from the Todoist calendar can’t be added to ${destination}`);
      return;
    }
    if (!todoistConnected) {
      toast.error("Connect Todoist in Settings before moving events to a task folder");
      setShowSettings(true);
      return;
    }

    const sendUpdates = await chooseGuestNotifications("delete", candidates.eligible);
    if (!sendUpdates) return;
    const pendingMoves = candidates.eligible.map((event) => ({
      event,
      input: todoistTaskInputFromCalendarEvent(event, { group }),
    }));
    const stagedTasks = stageTodoistTasks(pendingMoves.map(({ input }) => input));
    const stagedMoves = pendingMoves.map((move, index) => ({
      ...move,
      task: stagedTasks[index],
    }));
    const stagedTaskIds = stagedMoves.map(({ task }) => task.id);
    const eventIds = new Set(stagedMoves.map(({ event }) => event.id));
    prepareKeyboardMoveForRemovalRef.current?.();
    const restorePendingUpdates = supersedePendingResourceUpdates(eventIds);
    const renderedElements = renderedEventElements();
    const keyboardAnchor = renderedElements.find(
      (element) => element.dataset.eventKey === keyboardAnchorKey,
    );
    const keyboardFocusKey = keyboardAnchor
      ? findClosestEventKey(
          eventNavigationRectForElement(keyboardAnchor),
          renderedElements
            .filter((element) => !eventIds.has(element.dataset.calendarEventId ?? ""))
            .map(eventNavigationRectForElement),
        )
      : null;
    const keyboardFocusElement = keyboardFocusKey
      ? renderedElements.find((element) => element.dataset.eventKey === keyboardFocusKey)
      : null;
    const deleted = stagedMoves.map(({ event }) => ({
      event,
      index: eventsRef.current.findIndex(({ id }) => id === event.id),
    }));
    const restoreEvents = () => {
      eventIds.forEach((eventId) => {
        pendingTodoistCalendarRemovalIdsRef.current.delete(eventId);
      });
      setEvents((current) => restoreDeletedEvents(current, deleted));
      setSelected(new Set(eventIds));
      restorePendingUpdates();
    };

    eventIds.forEach((eventId) => {
      pendingTodoistCalendarRemovalIdsRef.current.add(eventId);
    });
    setEvents((current) => current.filter(({ id }) => !eventIds.has(id)));
    if (keyboardFocusKey && keyboardFocusElement?.dataset.calendarEventId) {
      const keyboardFocusEventId = keyboardFocusElement.dataset.calendarEventId;
      pendingRenderedEventFocusRef.current = {
        eventId: keyboardFocusEventId,
        eventKey: keyboardFocusKey,
      };
      selectionAnchorRef.current = keyboardFocusKey;
      eventNavigationHistoryRef.current.length = 0;
      setSelected(new Set([keyboardFocusEventId]));
    } else {
      setSelected(new Set());
    }
    if (!keyboardFocusKey) {
      window.requestAnimationFrame(() => {
        frontendDocument.querySelector<HTMLElement>(".calendar-workspace")
          ?.focus({ preventScroll: true });
      });
    }

    if (candidates.blocked.length) {
      toast.warning(
        `Skipped ${candidates.blocked.length} ${candidates.blocked.length === 1 ? "event" : "events"} from the Todoist calendar`,
      );
    }
    queueActionToast(
      stagedMoves.length === 1
        ? `Moved ${stagedMoves[0].event.title} to ${destination}`
        : `Moved ${stagedMoves.length} events to ${destination}`,
      {
        duration: toastDuration,
        onUndo: () => {
          removeLocalTodoistTasks(stagedTaskIds);
          restoreEvents();
        },
        onSubmit: async (reportProgress) => {
          const hasGoogleEvents = stagedMoves.some(({ event }) => event.provider === "google");
          if (hasGoogleEvents) setSyncing(true);
          try {
            const transfer = createCalendarToTaskTransfer(stagedMoves, {
              commitTask: commitStagedTodoistTask,
              deleteEvent: event => deleteGoogleEvent(event, sendUpdatesForEvent(event, sendUpdates), "single"),
            });
            const result = await transfer.commit(reportProgress);
            const failed = result.items.filter(item => item.phase === "create-failed");
            removeLocalTodoistTasks(failed.map(({ move }) => move.task.id));
            const restoreIds = new Set(result.items.filter(item => item.phase !== "complete").map(({ move }) => move.event.id));
            if (restoreIds.size) {
              restorePendingUpdates(restoreIds);
              restoreIds.forEach(id => pendingTodoistCalendarRemovalIdsRef.current.delete(id));
              setEvents(current => restoreDeletedEvents(current, deleted.filter(({ event }) => restoreIds.has(event.id))));
            }
            return calendarToTaskOutcome(result);
          } finally { if (hasGoogleEvents) setSyncing(false); }
        },
        resourceIds: [...eventIds, ...stagedTaskIds],
        onError: (error) => {
          setSyncing(false);
          removeLocalTodoistTasks(stagedTaskIds);
          restoreEvents();
          toast.error(error instanceof Error ? error.message : `Event could not be moved to ${destination}`);
        },
        submittingMessage: "Creating Todoist task…",
      },
    );
  }, [calendars, chooseGuestNotifications, commitStagedTodoistTask, removeLocalTodoistTasks, renderedEventElements, stageTodoistTasks, toastDuration, todoistConnected]);

  React.useEffect(() => {
    const handleCrossSurfaceMove = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const targetSurface = target?.closest(".right-sidebar")
        ? "sidebar"
        : target?.closest(".calendar-workspace")
          ? "calendar"
          : activeSelectionSurface;
      const action = crossSurfaceMoveShortcut({
        activeSurface: targetSurface,
        altKey: event.altKey,
        editable: isEditableTarget(event.target),
        key: event.key,
        metaKey: event.metaKey,
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
        shiftKey: event.shiftKey,
      });
      if (!action) return;

      if (action === "schedule-sidebar-task") {
        const taskId = target?.closest<HTMLElement>("[data-task-shell-id]")
          ?.dataset.taskShellId;
        const task = visibleTodoistTasks.find(({ id }) => id === taskId);
        if (!task) return;
        event.preventDefault();
        event.stopPropagation();
        try {
          rememberScheduledTask(task.id);
          const scheduled = scheduleTodoistTaskAtPresent(task);
          const start = new Date(scheduled.start);
          const eventKey = calendarEventKey(scheduled.calendarId, scheduled.id);
          pendingKeyboardScheduledEventRef.current = {
            eventId: scheduled.id,
            eventKey,
          };
          selectionAnchorRef.current = eventKey;
          setSelected(new Set([scheduled.id]));
          if (!renderedDays.some((day) => isSameDay(day, start))) {
            setWeekStart(calendarViewStart(start));
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Task could not be scheduled");
        }
        return;
      }

      const toSidebar = action === "sidebar-calendar-events";
      if (!toSidebar && action !== "triage-calendar-events") return;
      if (toSidebar && (event.ctrlKey || event.isComposing)) return;

      const focusedEventId = target?.closest<HTMLElement>("[data-calendar-event-id]")
        ?.dataset.calendarEventId;
      const eventIds = eventIdsForKeyboardAction(selected, focusedEventId ?? null);
      const requestedEvents = eventsRef.current.filter(({ id }) => eventIds.has(id));
      if (!requestedEvents.length) return;
      event.preventDefault();
      event.stopPropagation();
      if (toSidebar && event.repeat) return;
      const requestedEventIds = new Set(requestedEvents.map(({ id }) => id));
      const requestedEventKeys = renderedEventElements().flatMap((element) =>
        element.dataset.eventKey
          && requestedEventIds.has(element.dataset.calendarEventId ?? "")
          ? [element.dataset.eventKey]
          : []
      );
      const focusedEventKey = target
        ?.closest<HTMLElement>("[data-event-key]")
        ?.dataset.eventKey
        ?? null;
      const keyboardAnchorKey = resolveEventNavigationAnchorKey(
        selectionAnchorRef.current,
        focusedEventKey,
        requestedEventKeys,
      ) ?? requestedEventKeys[0] ?? null;
      if (toSidebar) setRightSidebarTab("todos");
      void moveCalendarEventsToTaskFolder(
        requestedEvents,
        keyboardAnchorKey,
        toSidebar ? taskList?.defaultGroup ?? TODOIST_ROOT_GROUP : "Ungrouped",
      );
    };
    addScopedKeyListener(document, handleCrossSurfaceMove, true);
    return () => removeScopedKeyListener(document, handleCrossSurfaceMove, true);
  }, [activeSelectionSurface, calendarViewStart, moveCalendarEventsToTaskFolder, rememberScheduledTask, renderedDays, renderedEventElements, scheduleTodoistTaskAtPresent, selected, taskList?.defaultGroup, visibleTodoistTasks]);

  React.useLayoutEffect(() => {
    const pending = pendingKeyboardScheduledEventRef.current;
    if (!pending || !events.some(({ id }) => id === pending.eventId)) return;
    if (!focusRenderedEvent(pending.eventKey, false)) return;
    const element = renderedEventElements().find(
      (candidate) => candidate.dataset.eventKey === pending.eventKey,
    );
    const startMinute = Number(element?.dataset.eventStartMinute);
    const scrollContainer = scrollRef.current;
    if (element && scrollContainer && Number.isFinite(startMinute)) {
      scrollContainer.scrollTo({
        behavior: "smooth",
        top: Math.max(
          0,
          startMinute * pixelsPerMinute
            - (scrollContainer.clientHeight - element.offsetHeight) / 2,
        ),
      });
    }
    pendingKeyboardScheduledEventRef.current = null;
  }, [events, focusRenderedEvent, pixelsPerMinute, renderedEventElements, weekStart]);

  const updateEventDetails = React.useCallback(async (updated: CalendarEvent) => {
    const original = eventsRef.current.find((event) => event.id === updated.id);
    if (!original) return false;
    const followsPendingCreation = pendingEventCreationsRef.current.has(updated.id)
      || hasActiveResourceCreation(updated.id);
    const sendUpdates = await chooseGuestNotifications("update", [updated]);
    if (!sendUpdates) {
      setEventDetailsPreview(null);
      return false;
    }
    finishOperation();
    if (selectionAnchorRef.current === calendarEventKey(original.calendarId, original.id)) {
      selectionAnchorRef.current = calendarEventKey(updated.calendarId, updated.id);
    }
    const [mutationOrigin] = rememberEventMutationOrigins([original]);

    const restoreOriginal = () => {
      setEvents((current) => current.map((event) =>
        event.id === mutationOrigin.id ? { ...mutationOrigin, ...(event.provider === "google" ? { description: event.description } : {}) } : event,
      ));
      setVisibleCalendars((current) => new Set(current).add(mutationOrigin.calendarId));
    };
    const restoreOriginalForUndo = () => {
      restoreOriginal();
      if (!followsPendingCreation) return;
      const eventKey = calendarEventKey(mutationOrigin.calendarId, mutationOrigin.id);
      selectionAnchorRef.current = eventKey;
      setSelected(new Set([mutationOrigin.id]));
      setRightSidebarTab("events");
      setSelectedEventTitleFocusMode("caret-end");
    };

    setEventDetailsPreview(null);
    setEvents((current) => current.map((event) =>
      event.id === updated.id ? { ...updated, ...(event.provider === "google" ? { description: event.description } : {}) } : event,
    ));
    setVisibleCalendars((current) => new Set(current).add(updated.calendarId));

    queueActionToast(`Updated ${updated.title}`, {
      coalesceKey: eventChangeCoalesceKey([updated.id]),
      duration: toastDuration,
      onSettled: () => clearEventMutationOrigins([updated.id]),
      onUndo: restoreOriginalForUndo,
      onSubmit: async () => {
        if (updated.provider !== "google") return;
        setSyncing(true);
        try {
          const result = await updateGoogleEvent(
            updated,
            sendUpdatesForEvent(updated, sendUpdates),
            mutationOrigin.calendarId,
            followsPendingCreation,
          );
          setEvents((current) => current.map((candidate) =>
            candidate.id === updated.id && candidate.calendarId === updated.calendarId
              ? applyGoogleEventSaveResult(candidate, result) : candidate));
        } finally {
          setSyncing(false);
        }
      },
      onError: (error) => {
        restoreOriginal();
        toast.error(error instanceof Error ? error.message : "Event changes could not be saved");
      },
      resourceIds: [updated.id],
      submittingMessage: "Saving event changes…",
    });
    return true;
  }, [chooseGuestNotifications, clearEventMutationOrigins, finishOperation, rememberEventMutationOrigins, toastDuration]);

  const respondToEventInvitation = React.useCallback(async (
    event: CalendarEvent,
    responseStatus: CalendarEventRsvpStatus,
  ) => {
    const selfAttendee = event.attendees?.find((attendee) => attendee.self);
    if (event.provider !== "google" || !selfAttendee?.email) {
      toast.error("Your attendee email is unavailable");
      return false;
    }
    const previousStatus: CalendarEventAttendeeResponseStatus =
      selfAttendee.responseStatus ?? "needsAction";
    const applyResponse = (status: CalendarEventAttendeeResponseStatus) => {
      setEvents((current) => current.map((candidate) =>
        candidate.id === event.id
          ? updateSelfParticipantResponse(candidate, status)
          : candidate,
      ));
      setEventDetailsPreview((current) => current?.id === event.id
        ? updateSelfParticipantResponse(current, status)
        : current);
    };

    applyResponse(responseStatus);
    setSyncing(true);
    try {
      await respondToGoogleEvent(event, responseStatus);
      toast.success(responseStatus === "accepted"
        ? "Invitation accepted"
        : responseStatus === "tentative"
          ? "Response set to maybe"
          : "Invitation declined");
      return true;
    } catch (error) {
      applyResponse(previousStatus);
      toast.error(error instanceof Error
        ? error.message
        : "Your response could not be saved");
      return false;
    } finally {
      setSyncing(false);
    }
  }, []);

  const createEventConference = React.useCallback(async (event: CalendarEvent) => {
    const conferenceLink = await createGoogleMeet(event);
    setEvents((current) => current.map((candidate) =>
      candidate.id === event.id ? { ...candidate, conferenceLink } : candidate,
    ));
    return conferenceLink;
  }, []);

  const bulkUpdateEventDetails = React.useCallback(async (
    updatedEvents: CalendarEvent[],
  ) => {
    if (!updatedEvents.length) return false;
    const updatedById = new Map(
      updatedEvents.map((event) => [event.id, event]),
    );
    const originals = eventsRef.current.filter((event) =>
      updatedById.has(event.id),
    );
    const originalsById = new Map(originals.map((event) => [event.id, event]));
    const calendarMoves = updatedEvents.filter((event) =>
      originalsById.get(event.id)?.calendarId !== event.calendarId,
    );
    const sourceCalendarCount = new Set(
      originals.map((event) => event.calendarId),
    ).size;
    const destinationCalendar = calendarMoves.length
      ? calendars.find((calendar) => calendar.id === calendarMoves[0].calendarId)
      : null;
    const confirmed = calendarMoves.length
      ? sourceCalendarCount <= 1 || await confirmBulkAction({
          action: "move",
          confirmLabel: `Move ${updatedEvents.length}`,
          count: updatedEvents.length,
          description: `These events currently belong to ${sourceCalendarCount} calendars. They will all be moved to ${destinationCalendar?.name ?? "the chosen calendar"}.`,
          threshold: 1,
          title: `Move ${updatedEvents.length} events to ${destinationCalendar?.name ?? "one calendar"}?`,
        })
      : await confirmBulkAction({
          action: "update",
          count: updatedEvents.length,
        });
    if (!confirmed) return false;
    const sendUpdates = await chooseGuestNotifications("update", updatedEvents);
    if (!sendUpdates) return false;
    const mutationOrigins = rememberEventMutationOrigins(originals);
    const updatedEventIds = updatedEvents.map(({ id }) => id);
    finishOperation();
    const cursorOriginal = originals.find(event =>
      calendarEventKey(event.calendarId, event.id) === selectionAnchorRef.current);
    const cursorUpdated = cursorOriginal && updatedById.get(cursorOriginal.id);
    if (cursorUpdated) selectionAnchorRef.current = calendarEventKey(cursorUpdated.calendarId, cursorUpdated.id);

    setEvents((current) => mergeSearchSnapshots(current, originals).map((event) =>
      updatedById.get(event.id) ?? event,
    ));
    if (destinationCalendar) {
      setVisibleCalendars((current) => new Set(current).add(destinationCalendar.id));
    }

    const restoreOriginals = (eventIds?: Set<string>) => {
      const snapshots = eventIds
        ? mutationOrigins.filter((event) => eventIds.has(event.id))
        : mutationOrigins;
      const focusedId =
        document.activeElement instanceof Element
          ? document.activeElement.closest<HTMLElement>("[data-calendar-event-id]")?.dataset
              .calendarEventId
          : null;
      const focusedOriginal = snapshots.find((event) => event.id === focusedId);
      if (focusedOriginal) {
        pendingRenderedEventFocusRef.current = {
          eventId: focusedOriginal.id,
          eventKey: calendarEventKey(focusedOriginal.calendarId, focusedOriginal.id),
        };
      }
      setEvents((current) => restoreEventSnapshots(current, snapshots));
    };

    queueActionToast(
      destinationCalendar
        ? `Moved ${updatedEvents.length} events to ${destinationCalendar.name}`
        : `Updated ${updatedEvents.length} events`,
      {
        resourceScoped: true,
        coalesceKey: eventChangeCoalesceKey(updatedEventIds),
        duration: toastDuration,
        onSettled: () => clearEventMutationOrigins(updatedEventIds),
        onUndo: ids => restoreOriginals(new Set(ids)),
        onSubmit: async (reportProgress, ids) => {
          const failedIds = new Set(await persistMovedEvents(
            updatedEvents.filter(event => ids.has(event.id)),
            reportProgress,
            sendUpdates,
            mutationOrigins,
          ));
          if (!failedIds.size) return;
          restoreOriginals(failedIds);
          throw new Error(
            `${failedIds.size} ${failedIds.size === 1 ? "event" : "events"} could not be updated`,
          );
        },
        onError: (error) => {
          toast.error(
            error instanceof Error ? error.message : "Bulk update could not be saved",
          );
        },
        resourceIds: updatedEvents.map(({ id }) => id),
        submittingMessage: destinationCalendar
          ? "Moving events to calendar…"
          : "Saving event changes…",
      },
    );
    // Keep the selection editor and focus available for the next field shortcut.
    return true;
  }, [calendars, chooseGuestNotifications, clearEventMutationOrigins, confirmBulkAction, finishOperation, persistMovedEvents, rememberEventMutationOrigins, toastDuration]);

  const keyboardMoveDependenciesRef = React.useRef<Record<string, unknown> | null>(null);
  React.useEffect(() => {
    const dependencies = { activeSelectionSurface, chooseGuestNotifications, persistMovedEvents, renderedDays, selected, toastDuration, updateEventDetails };
    const previous = keyboardMoveDependenciesRef.current;
    if (previous) console.debug("[BUG:KEYBOARD-MOVE] Handler dependencies changed", {
      changed: Object.keys(dependencies).filter((key) =>
        previous[key] !== dependencies[key as keyof typeof dependencies]
      ),
      activeSelectionSurface,
    });
    keyboardMoveDependenciesRef.current = dependencies;
    type KeyboardMoveSession = NonNullable<typeof keyboardMoveSessionRef.current>;

    const restoreEvents = (originals: CalendarEvent[], eventIds?: Set<string>) => {
      const snapshots = eventIds
        ? originals.filter((event) => eventIds.has(event.id))
        : originals;
      const focusedId = document.activeElement instanceof Element
        ? document.activeElement.closest<HTMLElement>("[data-calendar-event-id]")?.dataset.calendarEventId
        : null;
      const focusedOriginal = snapshots.find(event => event.id === focusedId);
      if (focusedOriginal) pendingRenderedEventFocusRef.current = {
        eventId: focusedOriginal.id,
        eventKey: calendarEventKey(focusedOriginal.calendarId, focusedOriginal.id),
      };
      setEvents((current) => restoreEventSnapshots(current, snapshots));
    };

    const keyboardEventUpdates = (
      session: KeyboardMoveSession,
      latestEvents: CalendarEvent[] = session.originals,
    ) => {
      const latestById = new Map(latestEvents.map((event) => [event.id, event]));
      return transformKeyboardEventSelection(session.originals, session).map((transformed) => ({
        ...(latestById.get(transformed.id) ?? transformed),
        allDay: transformed.allDay,
        end: transformed.end,
        start: transformed.start,
      }));
    };

    const keyboardTransformIsAtOrigin = (session: KeyboardMoveSession) =>
      keyboardEventUpdates(session).every((event, index) =>
        eventTimesMatch(event, session.originals[index])
      );

    const keyboardTransformOnlyResizes = (session: KeyboardMoveSession) =>
      !session.stackSelection && session.targetStart === null && isEventMoveAtOrigin(session);

    const queueKeyboardMoveToast = (
      session: KeyboardMoveSession,
      submitImmediately = false,
    ) => {
      if (
        keyboardMoveSessionRef.current !== session
        || keyboardTransformIsAtOrigin(session)
      ) return;
      const moved = keyboardEventUpdates(session);
      const resizedOnly = keyboardTransformOnlyResizes(session);
      session.action = queueActionToast(
        `${resizedOnly ? "Resized" : "Moved"} ${moved.length === 1 ? moved[0].title : `${moved.length} events`}`,
        {
          resourceScoped: true,
          duration: toastDuration,
          submitImmediately,
          onUndo: (ids) => {
            restoreEvents(session.originals, new Set(ids));
            if (keyboardMoveSessionRef.current === session) {
              keyboardMoveSessionRef.current = null;
            }
          },
          onSubmit: async (reportProgress, ids) => {
            if (keyboardMoveSessionRef.current === session) {
              keyboardMoveSessionRef.current = null;
            }
            const failedIds = new Set(await persistMovedEvents(
              moved.filter(event => ids.has(event.id)),
              reportProgress,
              session.sendUpdates ?? "none",
              session.originals,
              session.pendingCreationIds,
            ));
            if (!failedIds.size) return;
            restoreEvents(session.originals, failedIds);
            throw new Error(
              `${failedIds.size} ${failedIds.size === 1 ? "event" : "events"} could not be ${resizedOnly ? "resized" : "moved"}`,
            );
          },
          onError: (error) => {
            toast.error(
              error instanceof Error
                ? error.message
                : resizedOnly ? "Resize could not be saved" : "Move could not be saved",
            );
          },
          resourceIds: moved.map(({ id }) => id),
          submittingMessage: resizedOnly
            ? "Saving event duration…"
            : "Saving event move…",
        },
      );
      clearActionToastResourceHold(CALENDAR_KEYBOARD_TRANSFORM_HOLD_SCOPE);
    };

    const cancelKeyboardMoveAtOrigin = (session: KeyboardMoveSession) => {
      if (!keyboardTransformIsAtOrigin(session)) return false;
      if (session.idleTimer !== null) clearTimeout(session.idleTimer);
      session.idleTimer = null;
      session.action?.cancel();
      session.action = null;
      restoreEvents(session.originals);
      if (keyboardMoveSessionRef.current === session) {
        keyboardMoveSessionRef.current = null;
        clearActionToastResourceHold(CALENDAR_KEYBOARD_TRANSFORM_HOLD_SCOPE);
      }
      return true;
    };

    const initializeKeyboardMove = async (session: KeyboardMoveSession) => {
      if (
        keyboardMoveSessionRef.current !== session
        || cancelKeyboardMoveAtOrigin(session)
        || session.initializing
      ) return;
      session.initializing = true;
      const moved = keyboardEventUpdates(session);
      const sendUpdates = await chooseGuestNotifications("update", moved);
      session.initializing = false;
      if (keyboardMoveSessionRef.current !== session) return;
      if (!sendUpdates) {
        restoreEvents(session.originals);
        if (keyboardMoveSessionRef.current === session) {
          keyboardMoveSessionRef.current = null;
          clearActionToastResourceHold(CALENDAR_KEYBOARD_TRANSFORM_HOLD_SCOPE);
        }
        return;
      }
      if (
        keyboardMoveSessionRef.current !== session
        || cancelKeyboardMoveAtOrigin(session)
      ) return;
      session.sendUpdates = sendUpdates;
      queueKeyboardMoveToast(session, session.submitImmediately);
    };

    const scheduleKeyboardMoveIdleAction = (
      session: KeyboardMoveSession,
      delay?: number,
    ) => {
      if (
        keyboardMoveSessionRef.current !== session
        || cancelKeyboardMoveAtOrigin(session)
      ) return;
      session.idleTimer = restartKeyboardMoveIdleTimer({
        cancelTimer: clearTimeout,
        currentTimer: session.idleTimer,
        delay,
        onIdle: () => {
          session.idleTimer = null;
          if (session.sendUpdates === null) {
            void initializeKeyboardMove(session);
          } else {
            queueKeyboardMoveToast(session);
          }
        },
        scheduleTimer: setTimeout,
      });
    };

    prepareKeyboardMoveForRemovalRef.current = () => {
      const session = keyboardMoveSessionRef.current;
      if (!session) return;
      if (session.idleTimer !== null) clearTimeout(session.idleTimer);
      session.idleTimer = null;
      if (!session.action) queueKeyboardMoveToast(session);
      keyboardMoveSessionRef.current = null;
      clearActionToastResourceHold(CALENDAR_KEYBOARD_TRANSFORM_HOLD_SCOPE);
    };

    submitKeyboardMoveRef.current = () => {
      const session = keyboardMoveSessionRef.current;
      if (!session || keyboardTransformIsAtOrigin(session)) return false;
      if (session.idleTimer !== null) clearTimeout(session.idleTimer);
      session.idleTimer = null;
      if (session.action) return session.action.submit();
      session.submitImmediately = true;
      if (session.sendUpdates === null) {
        void initializeKeyboardMove(session);
      } else {
        queueKeyboardMoveToast(session, true);
      }
      return true;
    };

    let repeatDelayTimer: number | null = null;
    let repeatIntervalTimer: number | null = null;
    let repeatedKey: string | null = null;
    let repeatStartedAt = 0;
    let repeatTicks = 0;
    let lastMoveLogAt = 0;

    const stopKeyboardMoveRepeat = (reason = "restart") => {
      if (repeatedKey) console.debug("[BUG:KEYBOARD-MOVE] Repeat stopped", {
        key: repeatedKey,
        reason,
        ticks: repeatTicks,
        elapsedMs: Math.round(performance.now() - repeatStartedAt),
      });
      if (repeatDelayTimer !== null) window.clearTimeout(repeatDelayTimer);
      if (repeatIntervalTimer !== null) window.clearInterval(repeatIntervalTimer);
      repeatDelayTimer = null;
      repeatIntervalTimer = null;
      repeatedKey = null;
    };

    const moveSelectedEventsWithKeyboard = (
      keyboardEvent: KeyboardEvent,
      repeatOverride?: boolean,
    ) => {
      const selection = eventsRef.current.filter((event) => selected.has(event.id));
      const shortcutContext = {
        activeCalendar: activeSelectionSurface === "calendar",
        altKey: keyboardEvent.altKey,
        ctrlKey: keyboardEvent.ctrlKey,
        editable: isEditableTarget(keyboardEvent.target),
        includesAllDay: selection.some((event) => event.allDay),
        key: keyboardEvent.key,
        metaKey: keyboardEvent.metaKey,
        modalOpen: Boolean(frontendDocument.querySelector(".modal-backdrop")),
        repeat: repeatOverride ?? keyboardEvent.repeat,
        selectedCount: selection.length,
        shiftKey: keyboardEvent.shiftKey,
      };
      const moveShortcut = eventMoveShortcut(shortcutContext);
      const resizeShortcut = eventResizeShortcut(shortcutContext);
      const moveToPresent = isEventMoveToPresentShortcut(shortcutContext);
      const gapFillDirection = eventGapFillShortcut(shortcutContext);
      const stackDirection = eventStackShortcut(shortcutContext);
      if (!moveShortcut && !resizeShortcut && !moveToPresent && !gapFillDirection && !stackDirection) {
        if (keyboardEvent.altKey && keyboardEvent.key.startsWith("Arrow")) {
          console.debug("[BUG:KEYBOARD-MOVE] Shortcut rejected", shortcutContext);
        }
        return false;
      }

      keyboardEvent.preventDefault();
      keyboardEvent.stopPropagation();
      setEventDetailsPreview(null);

      if (gapFillDirection) {
        const filled = fillEventGap(
          selection[0],
          eventsRef.current.filter((event) => visibleRef.current.has(event.calendarId)),
          gapFillDirection,
        );
        if (filled) void updateEventDetails(filled);
        return true;
      }

      const selectionKey = selection
        .map((event) => `${event.calendarId}:${event.id}`)
        .sort()
        .join("|");
      let session = keyboardMoveSessionRef.current;
      let sessionStarted = false;
      if (
        !session
        || session.selectionKey !== selectionKey
      ) {
        const rememberedResizeEdge = keyboardResizeEdgeRef.current?.selectionKey
          === selectionKey
          ? keyboardResizeEdgeRef.current.activeEdge
          : null;
        session = {
          action: null,
          dayDelta: 0,
          resizeActiveEdge: rememberedResizeEdge,
          endMinuteDelta: 0,
          initializing: false,
          minuteDelta: 0,
          originals: selection,
          pendingCreationIds: new Set(
            selection
              .filter(({ id }) => hasActiveResourceCreation(id))
              .map(({ id }) => id),
          ),
          selectionKey,
          sendUpdates: null,
          startMinuteDelta: 0,
          submitImmediately: false,
          targetStart: null,
          stackSelection: false,
          idleTimer: null,
        };
        keyboardMoveSessionRef.current = session;
        sessionStarted = true;
      }

      if (stackDirection) session.stackSelection = true;
      if (moveToPresent || stackDirection === "down") {
        session.dayDelta = 0;
        session.minuteDelta = 0;
        session.targetStart = latestQuarterHour(new Date());
      } else {
        session.dayDelta += moveShortcut?.dayDelta ?? 0;
        session.minuteDelta += moveShortcut?.minuteDelta ?? 0;
      }
      if (resizeShortcut) {
        const firstResizeInSession = session.endMinuteDelta === 0
          && session.startMinuteDelta === 0;
        const contextualResizeEdge = firstResizeInSession
          ? resolveKeyboardResizeEdge({
              candidates: eventsRef.current.filter((candidate) =>
                visibleRef.current.has(candidate.calendarId)
              ),
              events: keyboardEventUpdates(session, selection),
              minuteDelta: resizeShortcut.minuteDelta,
              now: new Date(),
              preferredEdge: session.resizeActiveEdge,
            })
          : session.resizeActiveEdge;
        const nextResize = advanceKeyboardResizeTransform(
          {
            activeEdge: contextualResizeEdge,
            endMinuteDelta: session.endMinuteDelta,
            startMinuteDelta: session.startMinuteDelta,
          },
          resizeShortcut.minuteDelta,
          session.originals,
        );
        session.resizeActiveEdge = nextResize.activeEdge;
        session.endMinuteDelta = nextResize.endMinuteDelta;
        session.startMinuteDelta = nextResize.startMinuteDelta;
        if (nextResize.activeEdge) {
          keyboardResizeEdgeRef.current = {
            activeEdge: nextResize.activeEdge,
            selectionKey,
          };
        }
      }
      if (!sessionStarted) {
        if (session.action?.cancel()) session.action = null;
      }

      const moved = keyboardEventUpdates(session, selection);
      const logTime = performance.now();
      if (moveShortcut && (!shortcutContext.repeat || logTime - lastMoveLogAt >= 250)) {
        lastMoveLogAt = logTime;
        console.debug("[BUG:KEYBOARD-MOVE] Move applied", {
          key: keyboardEvent.key,
          source: repeatOverride ? "timer" : keyboardEvent.repeat ? "native-repeat" : "keydown",
          ticks: repeatTicks,
          intervalMs: KEYBOARD_MOVE_REPEAT_INTERVAL_MS,
          dayDelta: session.dayDelta,
          minuteDelta: session.minuteDelta,
          stepMinutes: moveShortcut.minuteDelta,
          selectedCount: selection.length,
        });
        const movedId = moved[0]?.id;
        window.requestAnimationFrame(() => {
          const element = renderedCalendarEventElements().find(
            (candidate) => candidate.dataset.calendarEventId === movedId,
          );
          console.debug("[BUG:KEYBOARD-MOVE] Render sample", {
            frameDelayMs: Math.round(performance.now() - logTime),
            rendered: Boolean(element),
            startMinute: element?.dataset.eventStartMinute,
            top: element?.style.top,
            scrollTop: scrollRef.current?.scrollTop,
          });
        });
      }
      const movedById = new Map(moved.map((event) => [event.id, event]));
      setActionToastResourceHold(
        CALENDAR_KEYBOARD_TRANSFORM_HOLD_SCOPE,
        session.originals.map(({ id }) => id),
      );
      if (moveShortcut || moveToPresent || stackDirection) {
        const focusedEventKey = keyboardEvent.target instanceof Element
          ? keyboardEvent.target.closest<HTMLElement>("[data-event-key]")
            ?.dataset.eventKey ?? null
          : null;
        const anchorEventKey = focusedEventKey ?? selectionAnchorRef.current;
        const movedAnchor = stackDirection
          ? [...moved].sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0]
          : moved.find((event) =>
          calendarEventKey(event.calendarId, event.id) === anchorEventKey
        ) ?? moved[0];
        if (movedAnchor) {
          const eventKey = calendarEventKey(movedAnchor.calendarId, movedAnchor.id);
          // A different day produces a new segment button. Keep the keyboard
          // inside Unplan so subsequent moves and Undo remain in scope.
          if (focusedEventKey) {
            pendingRenderedEventFocusRef.current = {
              eventId: movedAnchor.id,
              eventKey,
            };
          }

          pendingRenderedEventScrollRef.current = {
            edge: null,
            eventId: movedAnchor.id,
            eventKey,
          };
          const movedStart = parseISO(movedAnchor.start);
          if (!renderedDays.some((day) => isSameDay(day, movedStart))) {
            setWeekStart(calendarViewStart(movedStart));
          }
        }
      }
      if (resizeShortcut && session.resizeActiveEdge) {
        const focusedEventKey = keyboardEvent.target instanceof Element
          ? keyboardEvent.target.closest<HTMLElement>("[data-event-key]")
            ?.dataset.eventKey ?? null
          : null;
        const anchorEventKey = focusedEventKey ?? selectionAnchorRef.current;
        const resizedAnchor = moved.find((event) =>
          calendarEventKey(event.calendarId, event.id) === anchorEventKey
        ) ?? moved[0];
        if (resizedAnchor) {
          const activeEdge = session.resizeActiveEdge;
          const edgeDate = parseISO(
            activeEdge === "end" ? resizedAnchor.end : resizedAnchor.start,
          );
          const segmentDate = activeEdge === "end"
            ? new Date(edgeDate.getTime() - 1)
            : edgeDate;
          pendingRenderedEventScrollRef.current = {
            edge: activeEdge,
            eventId: resizedAnchor.id,
            eventKey: calendarEventKey(resizedAnchor.calendarId, resizedAnchor.id),
          };
          if (!renderedDays.some((day) => isSameDay(day, segmentDate))) {
            setWeekStart(calendarViewStart(segmentDate));
          }
        }
      }
      eventsRef.current = eventsRef.current.map(
        (event) => movedById.get(event.id) ?? event,
      );
      finishOperation();
      setEvents((current) => current.map((event) => movedById.get(event.id) ?? event));
      if (cancelKeyboardMoveAtOrigin(session)) return true;
      const idleDelay = resizeShortcut
        ? KEYBOARD_RESIZE_TOAST_DEBOUNCE_MS
        : undefined;
      if (sessionStarted) {
        scheduleKeyboardMoveIdleAction(session, idleDelay);
        return true;
      }
      if (session.sendUpdates === null) {
        scheduleKeyboardMoveIdleAction(session, idleDelay);
      } else if (session.action === null) {
        scheduleKeyboardMoveIdleAction(session, idleDelay);
      }
      return true;
    };

    const handleKeyboardMoveKeyDown = (keyboardEvent: KeyboardEvent) => {
      const isRepeatableVerticalMove = keyboardEvent.altKey
        && !keyboardEvent.ctrlKey
        && !keyboardEvent.metaKey
        && !keyboardEvent.shiftKey
        && (keyboardEvent.key === "ArrowUp" || keyboardEvent.key === "ArrowDown");
      if (keyboardEvent.repeat && repeatedKey === keyboardEvent.key) {
        keyboardEvent.preventDefault();
        keyboardEvent.stopPropagation();
        return;
      }

      const handled = moveSelectedEventsWithKeyboard(keyboardEvent);
      if (!handled || !isRepeatableVerticalMove || keyboardEvent.repeat) return;

      stopKeyboardMoveRepeat();
      repeatedKey = keyboardEvent.key;
      repeatStartedAt = performance.now();
      repeatTicks = 0;
      console.debug("[BUG:KEYBOARD-MOVE] Repeat started", {
        key: repeatedKey,
        delayMs: KEYBOARD_MOVE_REPEAT_DELAY_MS,
        intervalMs: KEYBOARD_MOVE_REPEAT_INTERVAL_MS,
      });
      repeatDelayTimer = window.setTimeout(() => {
        repeatDelayTimer = null;
        repeatTicks += 1;
        if (!moveSelectedEventsWithKeyboard(keyboardEvent, true)) {
          stopKeyboardMoveRepeat("shortcut-rejected");
          return;
        }
        repeatIntervalTimer = window.setInterval(() => {
          repeatTicks += 1;
          if (!moveSelectedEventsWithKeyboard(keyboardEvent, true)) {
            stopKeyboardMoveRepeat("shortcut-rejected");
          }
        }, KEYBOARD_MOVE_REPEAT_INTERVAL_MS);
      }, KEYBOARD_MOVE_REPEAT_DELAY_MS);
    };

    const handleKeyboardMoveKeyUp = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === repeatedKey || keyboardEvent.key === "Alt") {
        stopKeyboardMoveRepeat(`keyup:${keyboardEvent.key}`);
      }
    };

    addScopedKeyListener(window, handleKeyboardMoveKeyDown);
    window.addEventListener("keyup", handleKeyboardMoveKeyUp);
    const stopOnWindowBlur = () => stopKeyboardMoveRepeat("window-blur");
    window.addEventListener("blur", stopOnWindowBlur);
    return () => {
      submitKeyboardMoveRef.current = null;
      stopKeyboardMoveRepeat("effect-cleanup");
      removeScopedKeyListener(window, handleKeyboardMoveKeyDown);
      window.removeEventListener("keyup", handleKeyboardMoveKeyUp);
      window.removeEventListener("blur", stopOnWindowBlur);
    };
  }, [activeSelectionSurface, calendarViewStart, chooseGuestNotifications, finishOperation, persistMovedEvents, renderedDays, selected, toastDuration, updateEventDetails]);

  const updateSidebarTodoistTask = React.useCallback(async (
    task: TodoistTask,
    content: string,
    fallbackMessage: string,
  ) => {
    const updatedTask = { ...task, content };
    replaceLocalTodoistTask(updatedTask);
    try {
      await updateTodoistTask(task.id, {
        content,
        description: task.description,
      });
    } catch (error) {
      replaceLocalTodoistTask(task);
      toast.error(error instanceof Error ? error.message : fallbackMessage);
      throw error;
    }
  }, [replaceLocalTodoistTask, updateTodoistTask]);

  const moveSidebarTodoistTaskToGroup = React.useCallback((
    task: TodoistTask,
    group: string,
  ) => updateSidebarTodoistTask(
    task,
    todoistContentWithGroupChange(task.content, group),
    "Event group could not be updated",
  ), [updateSidebarTodoistTask]);

  const changeSidebarTodoistTasksCalendar = React.useCallback(async (
    tasks: TodoistTask[],
    calendarId: string,
    onRestoreFocus: () => void,
  ) => {
    const calendar = writableCalendars.find(({ id }) => id === calendarId);
    if (!calendar) {
      toast.error("That calendar is not available for editing");
      return false;
    }
    const moves = tasks.flatMap((task) => {
      const details = calendarEventDetailsFromTodoistContent(task.content);
      if (
        details.calendarId === calendarId
        && details.color?.toLocaleLowerCase() === calendar.backgroundColor.toLocaleLowerCase()
      ) return [];
      return [{
        original: task,
        updated: {
          ...task,
          content: todoistContentWithCalendar(
            task.content,
            calendarId,
            calendar.backgroundColor,
          ),
        },
      }];
    });
    if (!moves.length) return true;

    moves.forEach(({ updated }) => replaceLocalTodoistTask(updated));
    const calendarName = calendar.name;
    let failedTaskIds: Set<string> | null = null;
    const restoreTasks = (
      taskIds = new Set(moves.map(({ original }) => original.id)),
    ) => {
      moves.forEach(({ original }) => {
        if (taskIds.has(original.id)) replaceLocalTodoistTask(original);
      });
    };
    queueActionToast(
      moves.length === 1
        ? `Changed calendar to ${calendarName}`
        : `Changed ${moves.length} tasks to ${calendarName}`,
      {
        duration: toastDuration,
        onUndo: () => {
          restoreTasks();
          onRestoreFocus();
        },
        onSubmit: async (reportProgress) => {
          const { failed } = await runMutationBatch(
            moves,
            ({ updated }) => updateTodoistTask(updated.id, {
              content: updated.content,
              description: updated.description,
            }),
            (completed, total) => reportProgress(
              `Saving task calendars… ${completed}/${total}`,
            ),
          );
          if (!failed.length) return;
          failedTaskIds = new Set(failed.map(({ item }) => item.original.id));
          restoreTasks(failedTaskIds);
          throw new Error(
            `${failed.length} ${failed.length === 1 ? "task" : "tasks"} could not be updated`,
          );
        },
        onError: (error) => {
          if (!failedTaskIds) restoreTasks();
          onRestoreFocus();
          toast.error(error instanceof Error
            ? error.message
            : "Event task calendars could not be updated");
        },
        resourceIds: moves.map(({ original }) => original.id),
        submittingMessage: moves.length === 1
          ? "Saving task calendar…"
          : "Saving task calendars…",
      },
    );
    return true;
  }, [replaceLocalTodoistTask, toastDuration, updateTodoistTask, writableCalendars]);

  const moveSidebarTodoistTasksToTriage = React.useCallback((
    tasks: TodoistTask[],
    focusedTaskId: string,
  ) => {
    const moves = tasks.flatMap((task) => {
      const currentGroup = calendarEventDetailsFromTodoistContent(task.content).group
        ?.trim()
        .toLocaleLowerCase();
      return currentGroup === "ungrouped"
        ? []
        : [{
            original: task,
            updated: {
              ...task,
              content: todoistContentWithGroupChange(task.content, "Ungrouped"),
            },
          }];
    });
    if (!moves.length) return;

    moves.forEach(({ updated }) => replaceLocalTodoistTask(updated));
    let failedTaskIds: Set<string> | null = null;
    const restoreTasks = (
      taskIds = new Set(moves.map(({ original }) => original.id)),
      restoreFocus = false,
    ) => {
      moves.forEach(({ original }) => {
        if (taskIds.has(original.id)) replaceLocalTodoistTask(original);
      });
      if (restoreFocus && taskIds.has(focusedTaskId)) {
        setPendingTodoistFocusTaskId(focusedTaskId);
      }
    };
    queueActionToast(
      moves.length === 1
        ? `Moved ${todoistTaskDisplayTitle(moves[0].original.content)} to Triage`
        : `Moved ${moves.length} tasks to Triage`,
      {
        duration: toastDuration,
        onUndo: () => restoreTasks(undefined, true),
        onSubmit: async (reportProgress) => {
          const { failed } = await runMutationBatch(
            moves,
            ({ updated }) => updateTodoistTask(updated.id, {
              content: updated.content,
              description: updated.description,
            }),
            (completed, total) => reportProgress(
              `Moving tasks to Triage… ${completed}/${total}`,
            ),
          );
          if (!failed.length) return;
          failedTaskIds = new Set(failed.map(({ item }) => item.original.id));
          restoreTasks(failedTaskIds);
          throw new Error(
            `${failed.length} ${failed.length === 1 ? "task" : "tasks"} could not be moved to Triage`,
          );
        },
        onError: (error) => {
          if (!failedTaskIds) restoreTasks();
          toast.error(error instanceof Error ? error.message : "Tasks could not be moved to Triage");
        },
        resourceIds: moves.map(({ original }) => original.id),
        submittingMessage: moves.length === 1
          ? "Moving task to Triage…"
          : "Moving tasks to Triage…",
      },
    );
  }, [replaceLocalTodoistTask, toastDuration, updateTodoistTask]);

  const renameSidebarTodoistTask = React.useCallback((
    task: TodoistTask,
    title: string,
  ) => {
    const content = todoistContentWithTitle(task.content, title);
    const updatedTask = { ...task, content };
    replaceLocalTodoistTask(updatedTask);
    queueActionToast(`Renamed event to ${title}`, {
      duration: toastDuration,
      onUndo: () => replaceLocalTodoistTask(task),
      onSubmit: async () => {
        await updateTodoistTask(task.id, {
          content,
          description: task.description,
        });
      },
      onError: (error) => {
        replaceLocalTodoistTask(task);
        toast.error(error instanceof Error ? error.message : "Event could not be renamed");
      },
      resourceIds: [task.id],
      submittingMessage: "Saving event name…",
    });
    return Promise.resolve();
  }, [replaceLocalTodoistTask, toastDuration, updateTodoistTask]);

  const createSidebarTodoistTask = useTodoistTaskCreation({
    stageTasks: stageTodoistTasks,
    commitTask: commitStagedTodoistTask,
    removeTasks: removeLocalTodoistTasks,
    persistOrder: persistTodoistTaskOrder,
    duration: toastDuration,
  });
  const duplicateSidebarTodoistTask = React.useCallback((task: TodoistTask) =>
    createSidebarTodoistTask({
      content: task.content,
      description: task.description,
      ...(task.due?.datetime ? { dueDatetime: task.due.datetime } : {}),
    }, task.id), [createSidebarTodoistTask]);

  const todayInWeek = isWithinInterval(now, {
    start: renderStart,
    end: addDays(renderStart, renderedDayCount),
  });
  const nowDayIndex = renderedDays.findIndex((day) => isSameDay(day, now));
  const nowTop = (now.getHours() * 60 + now.getMinutes()) * pixelsPerMinute;
  const selectionRect = marquee
    ? {
        left: Math.min(marquee.x1, marquee.x2),
        top: Math.min(marquee.y1, marquee.y2),
        width: Math.abs(marquee.x2 - marquee.x1),
        height: Math.abs(marquee.y2 - marquee.y1),
      }
    : null;
  const creationPreviewCalendar = calendars.find(
    (calendar) => calendar.id === creationCalendarId,
  );
  const creationPreviewPalette = creationPreviewCalendar
    ? getEventPalette(creationPreviewCalendar.backgroundColor)
    : null;
  const creationIsAnchor = creationRange
    ? isEventCreationAnchor(creationRange)
    : false;
  const creationPreviewHeight = creationRange
    ? creationIsAnchor
      ? 2
      : Math.max(
          (creationRange.endMinute - creationRange.startMinute) * pixelsPerMinute - 2,
          6,
        )
    : 0;
  const creationPreviewDensity = eventVisualDensity(creationPreviewHeight);
  const creationPreviewDates = creationRange
    ? eventCreationDates(creationRange, renderedDays)
    : null;
  const todoistDropSegments = todoistCalendarDropPoint
    ? todoistCalendarDropSegments(
        draggedTodoistTasks,
        todoistCalendarDropPoint.dayIndex,
        todoistCalendarDropPoint.startMinute,
        renderedDayCount,
      )
    : [];
  const joinableVisibleEvents = React.useMemo(() => displayedEvents.filter(event =>
    visibleCalendars.has(event.calendarId)
    && new Date(event.end) > renderStart
    && new Date(event.start) < addDays(renderStart, renderedDayCount)
  ), [displayedEvents, visibleCalendars, renderStart, renderedDayCount]);
  useJoinNextCall(joinableVisibleEvents);

  const timedEventSegments = displayedEvents
    .filter((event) => !event.allDay && visibleCalendars.has(event.calendarId))
    .flatMap((event, eventIndex) => {
      const createdAt = event.createdAt ? Date.parse(event.createdAt) : Number.NaN;
      const sortOrder = Number.isNaN(createdAt) ? eventIndex : createdAt;
      return eventSegmentGeometries(
        event,
        renderStart,
        renderedDayCount,
        pixelsPerMinute,
      ).map((geometry) => ({
        event,
        geometry,
        key: eventSegmentKey(event, renderStart, geometry.dayIndex),
        sortOrder,
      }));
    });
  const timedEventLayouts = layoutTimedEventSegments(
    timedEventSegments.map(({ geometry, key, sortOrder }) => ({
      dayIndex: geometry.dayIndex,
      endMinute: geometry.endMinute,
      key,
      sortOrder,
      startMinute: geometry.top / pixelsPerMinute,
    })),
  );
  const showCalendarProjection = activeEventDrag && !activeEventDrag.overTaskSidebar;
  const activeDragEventKeys = new Set(
    activeEventDrag?.items.map(({ event }) =>
      calendarEventKey(event.calendarId, event.id),
    ) ?? [],
  );
  return (
    <main
      className={`calendar-shell${daily ? " calendar-shell-daily" : ""}`}
      data-daily-days={daily ? dayCount : undefined}
      style={daily ? { "--daily-day-count": dayCount } as React.CSSProperties : undefined}
      data-active-selection-surface={activeSelectionSurface}
      data-calendar-multi-selection={selected.size > 1 ? "true" : undefined}
      data-selection-navigation={navigationActive ? "true" : undefined}
      data-event-dragging={activeEventDrag ? "true" : undefined}
      onFocusCapture={(event) => activateSelectionSurfaceFromTarget(event.target)}
      onPointerDownCapture={(event) => {
        activateSelectionSurfaceFromTarget(event.target);
        if (event.button === 0) clearDocumentTextSelection();
      }}
    >
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
        <div className="brand-row">
          <div className="brand-lockup"><ProductMark /><span>unplan</span></div>
          <button className="icon-button" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X size={15} /></button>
        </div>

        <div className="date-command-slot">
          {!showDateCommandDialog && (
            <DateCommandField
              inputRef={dateCommandInputRef}
              onNavigate={navigateToDateCommand}
            />
          )}
        </div>

        <MiniMonthCalendar
          viewStart={weekStart}
          visibleDays={visibleDays}
          today={now}
          onSelectDate={setWeekStart}
        />

        <section className="calendar-list">
          <div className="section-heading"><span>Calendars</span><button type="button" onClick={() => void connectGoogle()} aria-label="Add Google account"><Plus size={14} /></button></div>
          {google.connected ? google.accounts.filter(
            (account) => account.status === "active",
          ).map((account) => (
            <div className="calendar-account-group" key={account.id}>
              <div className="calendar-account-label"><span>{account.email}</span><small>Google</small></div>
              {calendars.filter((calendar) => calendar.accountId === account.id).map((calendar) => {
                const visible = visibleCalendars.has(calendar.id);
                return (
                  <button className="calendar-toggle" key={calendar.id} onClick={() => toggleCalendar(calendar.id)}>
                    <span className="calendar-check" style={{ backgroundColor: visible ? calendar.backgroundColor : "transparent", borderColor: calendar.backgroundColor }}>{visible && <Check size={11} strokeWidth={3} />}</span>
                    <span className="calendar-name">{calendar.name}</span>
                    {visible ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                );
              })}
            </div>
          )) : calendars.map((calendar) => {
              const visible = visibleCalendars.has(calendar.id);
              return <button className="calendar-toggle" key={calendar.id} onClick={() => toggleCalendar(calendar.id)}><span className="calendar-check" style={{ backgroundColor: visible ? calendar.backgroundColor : "transparent", borderColor: calendar.backgroundColor }}>{visible && <Check size={11} strokeWidth={3} />}</span><span className="calendar-name">{calendar.name}</span>{visible ? <Eye size={13} /> : <EyeOff size={13} />}</button>;
            })}
        </section>

        <div className="sidebar-footer">
          {google.accounts.length ? (
            <ConnectedAccountsMenu
              accounts={google.accounts}
              onConnect={() => void connectGoogle()}
              onDisconnect={disconnectGoogle}
            />
          ) : (
            <GoogleConnectButton onClick={() => void connectGoogle()} disabled={syncing} />
          )}
          <button className="settings-button" onClick={() => setShowSettings(true)}><Settings size={15} /> Settings</button>
          <AppInformationLinks />
        </div>
      </aside>

      <section className="calendar-workspace" tabIndex={-1}>
        <header className="topbar">
          <div className="topbar-left">
            {!sidebarOpen && <button className="icon-button" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar"><Menu size={17} /></button>}
            <button className="today-button" onClick={goToToday}>Today</button>
            <div className="nav-pair"><button aria-label="Previous days" onClick={() => navigateDays(-dayCount)}><ChevronLeft size={17} /></button><button aria-label="Next days" onClick={() => navigateDays(dayCount)}><ChevronRight size={17} /></button></div>
            <h1>{weekLabel(weekStart, dayCount)}</h1>
          </div>

          {selected.size > 0 ? (
            <div className="selection-toolbar">
              <span>{selected.size} selected</span>
              <button onClick={copySelection}><Clipboard size={14} /> Copy</button>
              <button onClick={() => duplicateEvents(selectedEvents)}><Copy size={14} /> Duplicate <kbd>⌘D</kbd></button>
              <button className="delete-button" onClick={() => deleteEvents(selectedEvents)}><Trash2 size={14} /> Delete <kbd>⌫</kbd></button>
              <button className="icon-button" onClick={clearEventSelection}><X size={14} /></button>
            </div>
          ) : (
            <div className="sync-state" data-paused={actionToastSync.pausedResourceIds.length ? "true" : undefined}>{refreshing ? <LoaderCircle className="spin" size={14} /> : actionToastSync.pendingResourceIds.length ? <CloudOff size={14} /> : google.connected ? <Cloud size={14} /> : <CloudOff size={14} />}<span>{refreshing ? "Syncing" : actionToastSync.pausedResourceIds.length ? "Sync paused while editing" : actionToastSync.pendingResourceIds.length ? "Unsynced changes" : google.connected ? "Up to date" : "Demo calendar"}</span></div>
          )}

          <div className="topbar-right">
            <button className="topbar-search-button" onClick={openEventSearch} aria-label="Search all events and tasks"><Search size={14} /><span>Search</span><kbd>⌘ K</kbd></button>
            <button className="icon-button" onClick={requestCalendarRefresh} aria-label="Refresh" disabled={!google.connected}><RefreshCw size={15} /></button>
            <DayCountPicker dayCount={dayCount} maxDays={maxDays} onChange={changeDayCount} />
            <button className="icon-button" onClick={() => setShowShortcuts(true)} aria-label="Keyboard shortcuts"><CircleHelp size={16} /></button>
          </div>
        </header>

        <PriorityCalendarTriage
          tasks={priorityCalendarTriageTasks(visibleTodoistTasks, taskGroupParents)}
          onSchedule={(task, restore) => {
            const scheduled = scheduleTodoistTaskAtPresent(task, restore);
            const start = new Date(scheduled.start);
            if (!renderedDays.some((day) => isSameDay(day, start))) {
              setWeekStart(calendarViewStart(start));
            }
            pendingKeyboardScheduledEventRef.current = {
              eventId: scheduled.id,
              eventKey: calendarEventKey(scheduled.calendarId, scheduled.id),
            };
          }}
          onDelete={(task, restore) => deleteTodoistTasks([task], restore)}
          onSendToAi={openPriorityTaskCapture}
        />

        {!google.configured && !google.connected && (
          <div className="setup-banner"><Sparkles size={15} /><span>Demo mode is ready. Add a Google OAuth client ID to import your real calendars.</span><a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Set up Google <ExternalLink size={12} /></a></div>
        )}

        <div
          className="calendar-scroll"
          data-visible-find-active={visibleEventFindMatchKeys.size > 0 ? "true" : undefined}
          ref={scrollRef}
          onScroll={handleCalendarScroll}
        >
          <div className="calendar-canvas" style={calendarCanvasStyle}>
            <div className="calendar-header">
              <div className="timezone-cell">PDT</div>
              <div className="day-headings" style={{ gridTemplateColumns: `repeat(${renderedDayCount}, minmax(${daily ? 0 : 110}px, 1fr))` }}>
              {renderedDays.map((day) => {
                const isToday = isSameDay(day, now);
                return <button key={day.toISOString()} className={isToday ? "day-today" : ""}><span>{format(day, "EEE")}</span><strong>{format(day, "d")}</strong></button>;
              })}
              </div>
            </div>

            <div className="all-day-row">
              <div className="all-day-label">all-day</div>
              <div className="all-day-grid" style={{ backgroundSize: `calc(100% / ${renderedDayCount}) 100%` }}>
              {displayedEvents.filter((event) => event.allDay && visibleCalendars.has(event.calendarId)).map((event) => {
                const { dayIndex } = eventGeometry(
                  event,
                  renderStart,
                  pixelsPerMinute,
                );
                if (dayIndex < 0 || dayIndex >= renderedDayCount) return null;
                const palette = getCalendarEventPalette(event.color, event.calendarColor);
                const eventKey = calendarEventKey(event.calendarId, event.id);
                const isDragSource = activeDragEventKeys.has(eventKey);
                const positionStyle = eventInlinePosition(renderedDayCount, dayIndex);
                return (
                  <React.Fragment key={`${event.calendarId}-${event.id}`}>
                    {isDragSource && showCalendarProjection && (
                      <div
                        className="event-drop-projection event-drop-projection-all-day"
                        style={{
                          ...positionStyle,
                          "--event-accent": palette.accent,
                        } as React.CSSProperties}
                      />
                    )}
                    <button
                      aria-label={`${event.title}, all day${unsyncedEventIds.has(event.id) ? ", unsynced" : ""}`}
                      className={`all-day-event ${visibleEventFindMatchKeys.has(eventKey) ? "event-visible-find-match" : ""} ${selected.has(event.id) ? "event-selected" : ""} ${selected.has(event.id) && selected.size === 1 ? "event-selected-raised" : ""} ${isDragSource ? "event-drag-source" : ""}`}
                      data-attendance={isEventUnaccepted(event) ? "unaccepted" : undefined}
                      {...eventCaptureAttributes(event)}
                      data-calendar-event-id={event.id}
                      data-calendar-id={event.calendarId}
                      data-event-day-index={dayIndex}
                      data-event-end-minute={MINUTES_IN_DAY}
                      data-event-key={eventKey}
                      data-event-start-minute={0}
                      data-past={isEventPast(event, now)}
                      data-sync-status={unsyncedEventIds.has(event.id) ? "pending" : undefined}
                      onPointerDown={(pointer) => beginEventDrag(pointer, event)}
                      style={{
                        ...positionStyle,
                        "--event-accent": palette.accent,
                        "--event-surface-dark": palette.darkSurface,
                        "--event-surface-light": palette.lightSurface,
                      } as React.CSSProperties}
                    >
                      {event.title}
                    </button>
                  </React.Fragment>
                );
              })}
              </div>
            </div>

            <div
              className="calendar-body"
              style={{
                "--half-hour-offset": `${30 * pixelsPerMinute - 1}px`,
              } as React.CSSProperties}
            >
              <div
                aria-label="Time scale. Drag down to stretch or up to compress."
                aria-orientation="vertical"
                aria-valuemax={maxTimeScale}
                aria-valuemin={minTimeScale}
                aria-valuenow={pixelsPerMinute}
                className={`time-axis ${isDraggingTimeScale ? "time-axis-dragging" : ""}`}
                onKeyDown={adjustTimeScaleWithKeyboard}
                onLostPointerCapture={endTimeScaleDrag}
                onPointerCancel={endTimeScaleDrag}
                onPointerDown={beginTimeScaleDrag}
                onPointerMove={moveTimeScaleDrag}
                onPointerUp={endTimeScaleDrag}
                role="slider"
                style={{ height: gridHeight }}
                tabIndex={0}
                title="Drag vertically to change the time scale"
              >
                {visibleGridHours.map((hour) => <span key={hour} style={{ top: hour * 60 * pixelsPerMinute }}>{hour === 0 ? "" : format(new Date(2020, 0, 1, hour), "h a")}</span>)}
                {todayInWeek && nowDayIndex >= 0 && <time className="now-time-label" style={{ top: nowTop }}>{format(now, "h:mm")}</time>}
              </div>
              <div
                className="week-grid"
                ref={gridRef}
                style={{ height: gridHeight }}
                onPointerDown={beginGridInteraction}
                onDragOver={(event) => {
                  if (!event.dataTransfer.types.includes(TODOIST_DRAG_TYPE)) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  const rect = event.currentTarget.getBoundingClientRect();
                  const point = eventCreationPoint(
                    event.clientX - rect.left,
                    (event.clientY - rect.top) / pixelsPerMinute,
                    rect.width,
                    renderedDayCount,
                  );
                  setTodoistCalendarDropPoint((current) =>
                    current?.dayIndex === point.dayIndex
                      && current.startMinute === point.minute
                      ? current
                      : {
                          dayIndex: point.dayIndex,
                          startMinute: point.minute,
                        }
                  );
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setTodoistCalendarDropPoint(null);
                  }
                }}
                onDrop={dropTodoistTaskOnCalendar}
              >
            <div className="day-columns" style={{ gridTemplateColumns: `repeat(${renderedDayCount}, 1fr)` }}>{renderedDays.map((day) => <div key={day.toISOString()} />)}</div>
            <div className={`hour-lines ${gridLineDensity.showHalfHourLines ? "" : "hour-lines-major-only"}`}>{visibleGridHours.map((hour) => <span key={hour} style={{ top: hour * 60 * pixelsPerMinute }} />)}</div>
            {creationRange && creationPreviewPalette && (
              <button
                className={`calendar-event event-creation-preview event-density-${creationPreviewDensity}`}
                aria-label={creationDraft ? "Edit new event" : undefined}
                aria-hidden={creationDraft ? undefined : true}
                data-anchor={creationIsAnchor ? "true" : undefined}
                data-persistent={creationDraft ? "true" : undefined}
                disabled={!creationDraft}
                onClick={() => setRightSidebarTab("events")}
                onPointerDown={(pointer) => pointer.stopPropagation()}
                style={{
                  ...eventInlinePosition(renderedDayCount, creationRange.dayIndex),
                  top: creationRange.startMinute * pixelsPerMinute + 1,
                  height: creationPreviewHeight,
                  "--event-accent": creationPreviewPalette.accent,
                  "--event-surface-dark": creationPreviewPalette.darkSurface,
                  "--event-surface-light": creationPreviewPalette.lightSurface,
                } as React.CSSProperties}
                tabIndex={creationDraft ? 0 : -1}
                type="button"
              >
                <CalendarEventContent
                  density={creationPreviewDensity}
                  metaLabel={creationPreviewDates
                    ? formatTimeRange(
                        creationPreviewDates.start,
                        creationPreviewDates.end,
                      )
                    : undefined}
                  title={creationPreviewTitle.trim() || "New event"}
                />
              </button>
            )}
            {todoistDropSegments.map((segment) => {
              const calendar = calendars.find(({ id }) => id === segment.calendarId);
                const accent = getCalendarAccent(
                  calendar?.backgroundColor
                  ?? defaultTaskCalendar?.backgroundColor
                  ?? "#9ba1ad",
              );
              return (
                <div
                  aria-hidden="true"
                  className="event-drop-projection"
                  key={`todoist-drop-projection-${segment.taskId}-${segment.segmentIndex}`}
                  style={{
                    ...eventInlinePosition(renderedDayCount, segment.dayIndex),
                    top: segment.startMinute * pixelsPerMinute + 1,
                    height: Math.max(
                      (segment.endMinute - segment.startMinute) * pixelsPerMinute - 2,
                      6,
                    ),
                    "--event-accent": accent,
                  } as React.CSSProperties}
                />
              );
            })}
            {showCalendarProjection && timedEventSegments.flatMap(({ event, geometry, key }) => {
              if (!activeDragEventKeys.has(calendarEventKey(event.calendarId, event.id))) {
                return [];
              }
              const palette = getCalendarEventPalette(event.color, event.calendarColor);
              const layout = timedEventLayouts.get(key) ?? {
                left: 0,
                overlapping: false,
                width: 1,
                zIndex: 0,
              };
              return [(
                <div
                  className="event-drop-projection"
                  key={`drop-projection-${key}`}
                  style={{
                    ...eventInlinePosition(
                      renderedDayCount,
                      geometry.dayIndex,
                      layout.left,
                      layout.width,
                    ),
                    top: geometry.top + 1,
                    height: geometry.height - 2,
                    "--event-accent": palette.accent,
                  } as React.CSSProperties}
                />
              )];
            })}
            {timedEventSegments.map(({ event, geometry, key }) => {
              const isSelected = selected.has(event.id);
              const isDragSource = activeDragEventKeys.has(
                calendarEventKey(event.calendarId, event.id),
              );
              const palette = getCalendarEventPalette(event.color, event.calendarColor);
              const layout = timedEventLayouts.get(key) ?? {
                left: 0,
                overlapping: false,
                width: 1,
                zIndex: 0,
              };
              const renderedHeight = Math.max(geometry.height - 2, 0);
              const visualDensity = eventVisualDensity(renderedHeight);
              const isCompact = renderedHeight < 24;
              const isCondensed = visualDensity === "time";
              return (
                  <button
                    key={key}
                    className={`calendar-event event-density-${visualDensity} ${isCompact ? "event-compact" : ""} ${isCondensed ? "event-condensed" : ""} ${visibleEventFindMatchKeys.has(calendarEventKey(event.calendarId, event.id)) ? "event-visible-find-match" : ""} ${isSelected ? "event-selected" : ""} ${isDragSource ? "event-drag-source" : ""}`}
                    data-attendance={isEventUnaccepted(event) ? "unaccepted" : undefined}
                    {...eventCaptureAttributes(event)}
                      data-calendar-event-id={event.id}
                    data-calendar-id={event.calendarId}
                    data-event-day-index={geometry.dayIndex}
                    data-event-end-minute={geometry.endMinute}
                    data-event-key={calendarEventKey(event.calendarId, event.id)}
                    data-event-segment-end={geometry.isEnd ? "true" : undefined}
                    data-event-segment-start={geometry.isStart ? "true" : undefined}
                    data-event-start-minute={geometry.top / pixelsPerMinute}
                    data-marquee-event-id={event.id}
                    data-marquee-stack={layout.zIndex}
                    data-overlapping={layout.overlapping || undefined}
                    data-sync-status={unsyncedEventIds.has(event.id) ? "pending" : undefined}
                    style={{
                      ...eventInlinePosition(
                        renderedDayCount,
                        geometry.dayIndex,
                        layout.left,
                        layout.width,
                      ),
                      top: geometry.top + 1,
                      height: geometry.height - 2,
                      zIndex: 3 + layout.zIndex,
                      "--event-accent": palette.accent,
                      "--event-surface-dark": palette.darkSurface,
                      "--event-surface-light": palette.lightSurface,
                    } as React.CSSProperties}
                    onPointerDown={(pointer) => beginEventDrag(pointer, event)}
                    aria-label={`${event.title}, ${formatEventTime(event)}${unsyncedEventIds.has(event.id) ? ", unsynced" : ""}`}
                    data-past={isEventPast(event, now)}
                  >
                    {geometry.isStart && <span className="event-resize-handle event-resize-start" onPointerDown={(pointer) => beginEventResize(pointer, event, "start")} aria-label={`Adjust start of ${event.title}`} />}
                    <CalendarEventContent
                      density={visualDensity}
                      event={event}
                      renderedHeight={renderedHeight}
                    />
                    {geometry.isEnd && <span className="event-resize-handle event-resize-end" onPointerDown={(pointer) => beginEventResize(pointer, event, "end")} aria-label={`Adjust end of ${event.title}`} />}
                  </button>
              );
            })}
            {todayInWeek && nowDayIndex >= 0 && (
              <div className="now-line" style={{ top: nowTop }}>
                <span
                  className="now-line-today"
                  style={{
                    left: `calc(${nowDayIndex} * (100% / ${renderedDayCount}))`,
                    width: `calc(100% / ${renderedDayCount})`,
                  }}
                />
              </div>
            )}
            {selectionRect && <div className="selection-marquee" style={selectionRect} />}
              </div>
            </div>
          </div>
        </div>
      </section>

      {activeEventDrag && (
        <div className="event-drag-layer" aria-hidden="true">
          {activeEventDrag.items.map((item, index) => {
            const { event, visualDensity } = item;
            const displayedEvent = moveEvent(
              event,
              activeEventDrag.dayDelta,
              activeEventDrag.minuteDelta,
            );
            const palette = getCalendarEventPalette(event.color, event.calendarColor);
            const isCompact = item.height < 24;
            const isCondensed = visualDensity === "time";
            return (
              <div
                className={item.isAllDay
                  ? "all-day-event event-drag-overlay-card"
                  : `calendar-event event-drag-overlay-card event-density-${visualDensity} ${isCompact ? "event-compact" : ""} ${isCondensed ? "event-condensed" : ""}`}
                data-attendance={isEventUnaccepted(event) ? "unaccepted" : undefined}
                data-past={isEventPast(displayedEvent, now)}
                key={`${event.calendarId}-${event.id}-${index}`}
                style={{
                  height: item.height,
                  left: item.left,
                  top: item.top,
                  transform: `translate3d(${activeEventDrag.offsetX}px, ${activeEventDrag.offsetY}px, 0)`,
                  width: item.width,
                  "--event-accent": palette.accent,
                  "--event-surface-dark": palette.darkSurface,
                  "--event-surface-light": palette.lightSurface,
                } as React.CSSProperties}
              >
                {item.isAllDay ? event.title : (
                  <CalendarEventContent
                    density={visualDensity}
                    event={displayedEvent}
                    renderedHeight={item.height}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {showDateCommandDialog && (
        <div
          className="modal-backdrop date-command-backdrop"
          onMouseDown={closeDateCommand}
        >
          <section
            aria-label="Go to a date"
            aria-modal="true"
            className="date-command-dialog"
            onMouseDown={(event) => event.stopPropagation()}
            role="dialog"
          >
            <DateCommandField
              inputRef={dateCommandDialogInputRef}
              onCancel={closeDateCommand}
              onNavigate={navigateToDateCommand}
              surface="dialog"
            />
          </section>
        </div>
      )}

      {showShortcuts && (
        <div className="modal-backdrop" onMouseDown={() => setShowShortcuts(false)}>
          <section className="shortcuts-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-heading"><div><Command size={18} /><span><strong>Keyboard shortcuts</strong><small>Move through your week without breaking focus.</small></span></div><button className="icon-button" onClick={() => setShowShortcuts(false)}><X size={16} /></button></div>
            <div className="shortcut-grid">
              <span>Join the next call</span><kbd>⌘ J</kbd>
              <span>Go to today</span><kbd>T</kbd>
              <span>Back / forward through event selections</span><span><kbd>⌘ [</kbd> <kbd>⌘ ]</kbd></span>
              <span>New time entry</span><kbd>⌘ N</kbd>
              <span>New event at the latest 15-minute block</span><kbd>⌘ ⌥ N</kbd>
              <span>New event after / before selected event</span><span><kbd>N</kbd> <kbd>⌥ N</kbd></span>
              <span>Duplicate a past event at the latest 15-minute block</span><kbd>S</kbd>
              <span>Limitless history for a selected past event</span><kbd>⌘ P</kbd>
              <span>{frontendHost().timelineHistory?.destination === "project-three" ? "Project Three" : "Retrace"} for a selected past event</span><kbd>{frontendHost().timelineHistory?.altKey === false ? "⌘ ⇧ P" : "⌘ ⌥ ⇧ P"}</kbd>
              <span>Deeplog time entries for a selected past event</span><kbd>⌥ P</kbd>
              <span>Sync calendars</span><kbd>R</kbd>
              <span>Previous / next period</span><span><kbd>K</kbd> <kbd>J</kbd></span>
              <span>Navigate between events</span><span><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd></span>
              <span>Move selected events by one day</span><span><kbd>⌥ ←</kbd> <kbd>⌥ →</kbd></span>
              <span>Move selected events by 15 minutes</span><span><kbd>⌥ ↑</kbd> <kbd>⌥ ↓</kbd></span>
              <span>Stack selected events without gaps</span><kbd>⌥ ⌘ ↑</kbd>
              <span>Stack selection and move to the latest 15-minute block</span><kbd>⌥ ⌘ ↓</kbd>
              <span>Previous / next day (no event selected)</span><span><kbd>⌥ ⇧ ←</kbd> <kbd>⌥ ⇧ →</kbd></span>
              <span>Shorten / lengthen selected events from the bottom</span><span><kbd>⌥ ⇧ ↑</kbd> <kbd>⌥ ⇧ ↓</kbd></span>
              <span>Fill gap to previous / next event</span><span><kbd>⌥ ⇧ ⌘ ↑</kbd> <kbd>⌥ ⇧ ⌘ ↓</kbd></span>
              <span>Move task to adjacent folder</span><span><kbd>⌥ ⇧ ↑</kbd> <kbd>⌥ ⇧ ↓</kbd></span>
              <span>Move task to parent / first child</span><span><kbd>⌥ ⇧ ←</kbd> <kbd>⌥ ⇧ →</kbd></span>
              <span>Focus calendar / sidebar</span><span><kbd>⌘ ↓</kbd> <kbd>⌘ →</kbd></span>
              <span>Toggle left sidebar</span><kbd>⌘ \\</kbd>
              <span>Schedule sidebar task now</span><kbd>⌘ ⇧ ←</kbd>
              <span>Add selected events to task folder</span><kbd>{frontendHost().timelineHistory?.altKey === false ? "⌘ ⌥ ⇧ P" : "⌘ ⇧ P"}</kbd>
              <span>Move calendar event to task sidebar</span><kbd>⌥ ⇧ →</kbd>
              <span>Move calendar event to Triage</span><kbd>⌘ ⇧ →</kbd>
              <span>Go to any date</span><kbd>⌘ G</kbd>
              <span>Find visible calendar events</span><kbd>⌘ F</kbd>
              <span>Next / previous visible search result</span><span><kbd>↵</kbd> <kbd>⇧ ↵</kbd></span>
              <span>Select visible search result</span><kbd>⌘ ↵</kbd>
              <span>Edit search matches in sidebar</span><kbd>⌘ →</kbd>
              <span>Search all events and tasks</span><kbd>⌘ K</kbd>
              <span>Open settings</span><kbd>⌘ ,</kbd>
              <span>Priority triage, or review extracted / event tasks</span><kbd>⌘ E</kbd>
              <span>Change selected events’ calendar</span><kbd>C</kbd>
              <span>Duplicate selected events</span><kbd>⌘ D</kbd>
              <span>Duplicate and drag an event</span><kbd>⌘ drag</kbd>
              <span>Copy / paste events</span><span><kbd>⌘ C</kbd> <kbd>⌘ V</kbd></span>
              <span>Delete selected occurrences only</span><kbd>⌘ ⌫</kbd>
              <span>Undo pending action</span><kbd>⌘ Z</kbd>
              <span>Previous calendar position</span><kbd>⌘ Z</kbd>
              <span>Redo calendar position</span><kbd>⌘ ⇧ Z</kbd>
              <span>Submit pending action now</span><kbd>⌘ ↵</kbd>
              <span>Toggle multiple events</span><kbd>⌘ click</kbd>
              <span>Marquee selection</span><kbd>⇧ drag</kbd>
              <span>Go back / clear selection</span><kbd>Esc</kbd>
              <span>Create or edit follow-up</span><kbd>F</kbd>
              <span>Show this window</span><kbd>?</kbd>
            </div>
          </section>
        </div>
      )}
      {showVisibleEventFinder && (
        <VisibleEventFinder
          onEditMatches={editSearchMatches}
          activeEventKey={selectedEvents.length === 1
            ? calendarEventKey(selectedEvents[0].calendarId, selectedEvents[0].id)
            : null}
          getViewportEvents={viewportEventCandidates}
          inputRef={visibleEventFinderInputRef}
          onCancel={cancelVisibleEventFinder}
          onCommit={commitVisibleEventFinderSelection}
          onMatchesChange={setVisibleEventFindMatchKeys}
          onNavigate={navigateToVisibleEvent}
        />
      )}
      {showNewTimeEntry && (
        <NewTimeEntryDialog
          calendars={writableCalendars}
          defaultCalendarId={defaultCalendar?.id ?? null}
          onClose={() => setShowNewTimeEntry(false)}
          onCreate={({ allDay, calendarId, end, start, title }) => {
            createEvent(title, calendarId, { allDay, calendarId, end, start });
            setShowNewTimeEntry(false);
          }}
        />
      )}
      {showEventSearch && (
        <EventSearchDialog
          onEditMatches={editSearchMatches}
          onBulkTasksCalendar={(tasks, calendarId) => {
            const latestById = new Map(visibleTodoistTasks.map(task => [task.id, task]));
            const latest = tasks.flatMap(task => latestById.get(task.id) ?? []);
            if (latest.length !== tasks.length) return Promise.reject(new Error("A task changed since this review. Search again before applying."));
            return changeSidebarTodoistTasksCalendar(latest, calendarId, () => undefined);
          }}
          calendars={calendars}
          onOpenChange={setEventSearchOpen}
          onSelectEvent={navigateToSearchEvent}
          onSelectTask={navigateToSearchTask}
          open
          searchEvents={searchEvents}
          tasks={visibleTodoistTasks}
        />
      )}
      <BulkConfirmationDialog
        request={bulkConfirmation}
        onCancel={cancelBulkAction}
        onConfirm={confirmPendingBulkAction}
      />
      <GuestNotificationDialog
        request={guestNotification}
        onCancel={cancelGuestNotification}
        onChoose={chooseSendUpdates}
      />
      <RecurringDeleteDialog
        request={recurringDelete}
        onCancel={cancelRecurringDelete}
        onChoose={chooseRecurringScope}
      />
      {showFollowUpManager && <FollowUpManager
        items={followUps.items}
        dueIds={followUps.due.map(({ id }) => id)}
        calendars={calendars}
        onSave={followUps.save}
        onStop={followUps.stop}
        onClose={() => setShowFollowUpManager(false)}
        syncError={followUps.error ?? (!followUps.connected ? "Connect Todoist in Settings to sync follow-ups. Existing local schedules will be migrated automatically." : null)}
        onReviewDue={() => void openFollowUpReview()}
      />}
      {followUpSource && <FollowUpSetupDialog
        event={followUpSource}
        existing={followUps.items.find((item) => item.event.id === followUpSource.id && item.event.calendarId === followUpSource.calendarId)}
        onSave={followUps.save}
        onStop={followUps.stop}
        onClose={() => setFollowUpSource(null)}
      />}
      {showFollowUpReview && <FollowUpReviewDialog items={followUps.due} onResolve={resolveFollowUp} onClose={closeFollowUpReview} onComplete={completeFollowUpReview} />}
      {folderSelection && <CalendarTaskFolderDialog
        count={folderSelection.length}
        groups={todoistGroups}
        onCreateFolder={createFolderFromPicker}
        onClose={() => setFolderSelection(null)}
        onAssign={(group) => {
          setFolderSelection(null);
          void moveCalendarEventsToTaskFolder(folderSelection, null, group);
        }}
      />}
      <TaskTriageDialog
        onCreateFolder={createFolderFromPicker}
        calendars={writableCalendars}
        tasks={visibleTodoistTasks}
        extractedTasks={extractedReviewTasks}
        onSkipExtracted={skipExtractedTask}
        followUpTasks={priorityReviewTasksForCalendar}
        onSkipFollowUp={skipCalendarFollowUp}
        onPreviousFollowUp={previousCalendarFollowUp}
        onSkipNormal={skipNormalTask}
        onPreviousNormal={canGoBackNormal ? previousNormalTask : undefined}
        groups={todoistGroups}
        phase={triagePhase}
        onCompleteFollowUp={completeTaskFollowUpTriage}
        onFollowUpTask={async (task, date, onRestore, period) => {
          if (!Number.isFinite(date.getTime())) throw new Error("Choose a follow-up time");
          const reference = new Date();
          const refreshImmediately = date.getTime() <= reference.getTime();
          const content = refreshImmediately ? priorityTaskContentRefreshedNow(task, taskGroupParents, reference)
            : priorityTaskContentWithReviewAt(task, date, reference, period);
          const restore = taskTriageRestoration(() => replaceLocalTodoistTask(task), onRestore);
          replaceLocalTodoistTask({ ...task, content, optimistic: true });
          if (refreshImmediately) {
            setNow(reference);
          }
          queueActionToast(refreshImmediately ? `Refreshed ${todoistTaskDisplayTitle(task.content)} for task triage`
            : `Follow up ${todoistTaskDisplayTitle(task.content)} on ${date.toLocaleString()}`, {
            duration: toastDuration,
            resourceIds: [task.id],
            onUndo: restore.undo,
            onSubmit: async () => {
              await updateTodoistTask(task.id, { content, description: task.description });
            },
            onError: (error) => {
              restore.failure();
              toast.error(error instanceof Error ? error.message : "Follow-up could not be saved");
            },
          });
        }}
        onAssignGroup={async (task, group, intent) => {
          const title = todoistTaskDisplayTitle(task.content);
          const taskDetails = calendarEventDetailsFromTodoistContent(task.content);
          const taskCalendar = writableCalendars.find(
            ({ id }) => id === taskDetails.calendarId,
          ) ?? defaultTaskCalendar;
          const groupedTask = {
            ...task,
            content: intent === "keep" ? taskTriageKeepContent(task, group) : todoistContentWithGroupChange(
              taskCalendar
                ? todoistContentWithCalendar(task.content, taskCalendar.id)
                : task.content,
              group,
            ),
            optimistic: true,
          };
          setReturningTriageTask(null);
          replaceLocalTodoistTask(groupedTask);
          queueActionToast(`Moved ${title} to ${group === "Ungrouped" ? "Retriage" : group}`, {
            duration: toastDuration,
            onUndo: () => {
              setTaskTriageMode("normal");
              setReturningTriageTask({ direction: "right", id: task.id });
              replaceLocalTodoistTask(task);
              setShowTaskTriage(true);
            },
            onSubmit: async () => {
              await updateTodoistTask(task.id, {
                content: groupedTask.content,
                description: task.description,
              });
            },
            onError: (error) => {
              replaceLocalTodoistTask(task);
              toast.error(error instanceof Error ? error.message : "Task group could not be updated");
            },
            resourceIds: [task.id],
            submittingMessage: `Moving task to ${group}…`,
          });
        }}
        onCompleteTask={async (task, onRestore) => {
          removeLocalTodoistTasks(new Set([task.id]));
          const restore = taskTriageRestoration(() => replaceLocalTodoistTask(task), onRestore);
          queueActionToast(`Completed ${todoistTaskDisplayTitle(task.content)}`, {
            duration: toastDuration, resourceIds: [task.id], onUndo: restore.undo,
            onSubmit: () => completeTodoistTask(task.id),
            onError: error => { restore.failure(); toast.error(error instanceof Error ? error.message : "Task completion could not be saved"); },
          });
        }}
        onReturnAnimationEnd={(taskId) => setReturningTriageTask((current) =>
          current?.id === taskId ? null : current
        )}
        onOpenChange={setShowTaskTriage}
        onRenameTask={renameSidebarTodoistTask}
        onRestorePriorityTask={({ task, direction }) => {
          setTaskTriageMode("follow-up");
          setReturningTriageTask({ id: task.id, direction });
          setShowTaskTriage(true);
        }}
        onScheduleTask={async (task, onRestore) => {
          const restore = isExtractedTodoistTask(task, extractionProject?.id) ? (reason: "undo" | "failure" = "undo") => {
            if (reason === "undo") {
              setTaskTriageMode("extracted");
              setReturningTriageTask({ id: task.id, direction: "left" });
              setShowTaskTriage(true);
            }
            onRestore?.(reason);
          } : onRestore;
          scheduleTodoistTaskAtPresent(task, restore);
        }}
        onResolveExtracted={async (task, resolution) => {
          if (resolution === "keep" && !defaultTaskCalendar) {
            throw new Error("A writable task calendar is required");
          }
          if (resolution === "keep" && !taskExtractionDestination) {
            throw new Error("Create another Todoist project to keep extracted tasks");
          }
          const title = todoistTaskDisplayTitle(task.content);
          const returnDirection = resolution === "keep" ? "right" : "left";
          const stagedTask = resolution === "keep" ? {
            ...task,
            content: todoistContentWithGroupChange(
              todoistContentWithCalendar(task.content, defaultTaskCalendar!.id),
              "Ungrouped",
            ),
            optimistic: true,
            projectId: taskExtractionDestination!.id,
          } : null;
          setReturningTriageTask(null);
          optimisticallyRemoveExtractedTask(task.id);
          if (stagedTask) replaceLocalTodoistTask(stagedTask, "end");
          queueActionToast(
            resolution === "keep"
              ? `Kept ${title} in Ungrouped`
              : `Deleted ${title}`,
            {
              duration: toastDuration,
              onUndo: () => {
                if (stagedTask) removeLocalTodoistTasks([stagedTask.id]);
                setTaskTriageMode("extracted");
                setReturningTriageTask({ direction: returnDirection, id: task.id });
                restoreExtractedTask(task);
                setShowTaskTriage(true);
              },
              onSubmit: async () => {
                const resolvedTask = await resolveExtractedTask(
                  task,
                  resolution,
                  defaultTaskCalendar?.id,
                );
                if (resolvedTask) replaceLocalTodoistTask(resolvedTask, "end");
              },
              onError: (error) => {
                if (stagedTask) removeLocalTodoistTasks([stagedTask.id]);
                restoreExtractedTask(task);
                toast.error(
                  error instanceof Error
                    ? error.message
                    : "Extracted task could not be triaged",
                );
              },
              resourceIds: [task.id],
              submittingMessage: resolution === "keep"
                ? "Moving extracted task to Ungrouped…"
                : "Deleting extracted task…",
            },
          );
        }}
        open={!taskTriage && showTaskTriage}
        returningTask={returningTriageTask}
        ungroupedTasks={normalReviewTasks}
      />
      <SettingsDialog
        calendars={writableCalendars}
        defaultCalendarId={defaultCalendar?.id ?? null}
        defaultTaskCalendarId={defaultTaskCalendar?.id ?? null}
        defaultPastCalendarId={defaultPastCalendar?.id ?? null}
        onDefaultPastCalendarChange={setPastCalendarId}
        onDefaultCalendarChange={setDefaultCalendarId}
        onDefaultTaskCalendarChange={setDefaultTaskCalendarId}
        open={showSettings}
        onOpenChange={setShowSettings}
        todoistConnected={todoistConnected}
        todoistToken={todoistToken}
        onSaveTodoistToken={saveTodoistToken}
        onDisconnectTodoist={disconnectTodoist}
        todoistProjects={todoistProjects}
        todoistSections={todoistSections}
        todoistProjectId={todoistProjectId}
        todoistSectionId={todoistSectionId}
        onTodoistDestinationChange={setTodoistDestination}
      />
      <TodoistBucketPickerDialog
        bucketProjectIds={todoistBucketProjectIds}
        onCancel={cancelTodoistBucketSelection}
        onSelect={chooseTodoistBucketProject}
        projects={todoistProjects}
        request={todoistBucketSelectionRequest}
      />
      <RightSidebar
        activeTab={rightSidebarTab}
        eventCount={selectedEvents.length}
        todoCount={sidebarTasks.length}
        onTabChange={(tab) => {
          setSelectedEventTitleFocusMode(tab === "events" ? "caret-end" : null);
          setRightSidebarTab(tab);
        }}
      >
        {rightSidebarTab === "todos" ? (
          <TodoistSidebar
            calendarDropProjection={calendarTaskDropProjection}
            calendars={calendars}
            connected={todoistConnected}
            customGroups={sidebarGroups}
            error={todoistError || followUps.error}
            focusTaskId={pendingTodoistFocusTaskId}
            loading={todoistLoading}
            onCalendarDragEnd={() => {
              setDraggedTodoistTasks([]);
              setTodoistCalendarDropPoint(null);
            }}
            onCalendarDragStart={(tasks) => {
              setDraggedTodoistTasks(tasks);
              setTodoistCalendarDropPoint(null);
            }}
            onChangeTasksCalendar={changeSidebarTodoistTasksCalendar}
            onCreateGroup={(group) => setTodoistCustomGroups((current) => {
              const next = current.some(
                (candidate) => candidate.toLocaleLowerCase() === group.toLocaleLowerCase(),
              ) ? current : [...current, group];
              frontendStorage.setItem(
                TODOIST_CUSTOM_GROUPS_STORAGE_KEY,
                JSON.stringify(next),
              );
              return next;
            })}
            onCreateTask={(title) => void createSidebarTodoistTask({
              content: todoistContentFromTaskTitle(title, taskList?.defaultGroup ?? TODOIST_ROOT_GROUP),
            })}
            onDeleteTasks={deleteTodoistTasks}
            onDuplicateTask={duplicateSidebarTodoistTask}
            onFocusTaskHandled={handleTodoistTaskFocus}
            onDeleteGroup={(group) => setTodoistCustomGroups((current) => {
              const next = current.filter((candidate) => candidate !== group);
              frontendStorage.setItem(
                TODOIST_CUSTOM_GROUPS_STORAGE_KEY,
                JSON.stringify(next),
              );
              return next;
            })}
            onMoveTaskToGroup={moveSidebarTodoistTaskToGroup}
            onMoveTasksToTriage={moveSidebarTodoistTasksToTriage}
            onQueueTaskKeyboardMove={(task, group, orderedTaskIds, previousOrderedTaskIds, restoreFolderState) => {
              const groupedTask = group === null
                ? task
                : {
                    ...task,
                    content: todoistContentWithGroupChange(task.content, group),
                  };
              let session = keyboardTaskGroupMoveSessionRef.current;
              let continuingSession = session?.taskId === task.id;
              if (continuingSession && session) {
                if (session.toastTimer !== null) {
                  clearTimeout(session.toastTimer);
                  session.toastTimer = null;
                } else if (session.action?.cancel()) {
                  session.action = null;
                } else {
                  continuingSession = false;
                }
              }
              if (!session || !continuingSession) {
                session = {
                  action: null,
                  latestTask: groupedTask,
                  originalTask: task,
                  originalComparableTaskOrder: applyTodoistTaskOrder(
                    todoistTasks,
                    previousOrderedTaskIds,
                  ).map(({ id }) => id),
                  originalTaskOrder: todoistTasks.map(({ id }) => id),
                  restoreFolderStates: [],
                  taskId: task.id,
                  toastTimer: null,
                };
              }
              session.latestTask = groupedTask;
              session.restoreFolderStates.push(restoreFolderState);
              keyboardTaskGroupMoveSessionRef.current = session;

              const projectedTaskOrder = applyTodoistTaskOrder(
                todoistTasks,
                orderedTaskIds,
              ).map(({ id }) => id);
              const { folderChanged, orderChanged } = todoistKeyboardTaskMoveChanges({
                latestContent: groupedTask.content,
                nextTaskIds: projectedTaskOrder,
                originalContent: session.originalTask.content,
                originalTaskIds: session.originalComparableTaskOrder,
              });

              const restoreMoveSession = () => {
                replaceLocalTodoistTask(session.originalTask);
                reorderLocalTodoistTasks(session.originalTaskOrder);
                session.restoreFolderStates.toReversed().forEach((restore) => restore());
              };
              replaceLocalTodoistTask(groupedTask);
              reorderLocalTodoistTasks(orderedTaskIds);
              if (!folderChanged && !orderChanged) {
                restoreMoveSession();
                keyboardTaskGroupMoveSessionRef.current = null;
                return;
              }
              const destinationGroup = calendarEventDetailsFromTodoistContent(
                groupedTask.content,
              ).group?.trim() || "Ungrouped";
              session.toastTimer = setTimeout(() => {
                session.toastTimer = null;
                if (keyboardTaskGroupMoveSessionRef.current !== session) return;
                session.action = queueActionToast(
                  folderChanged
                    ? `Moved ${todoistTaskDisplayTitle(task.content)} to ${todoistGroupDisplayName(destinationGroup)}`
                    : `Moved ${todoistTaskDisplayTitle(task.content)}`,
                  {
                    duration: toastDuration,
                    onUndo: () => {
                      restoreMoveSession();
                      if (keyboardTaskGroupMoveSessionRef.current === session) {
                        keyboardTaskGroupMoveSessionRef.current = null;
                      }
                    },
                    onSubmit: async () => {
                      if (keyboardTaskGroupMoveSessionRef.current === session) {
                        keyboardTaskGroupMoveSessionRef.current = null;
                      }
                      if (folderChanged) {
                        await updateTodoistTask(session.taskId, {
                          content: session.latestTask.content,
                          description: session.latestTask.description,
                        });
                      }
                      if (orderChanged) {
                        try {
                          await persistTodoistTaskOrder(session.originalTaskOrder);
                        } catch {
                          toast.warning("Task moved, but its new order could not be saved");
                        }
                      }
                    },
                    onError: (error) => {
                      const newerSession = keyboardTaskGroupMoveSessionRef.current;
                      if (!newerSession || newerSession.taskId !== session.taskId) {
                        restoreMoveSession();
                      }
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Task group could not be updated",
                      );
                    },
                    resourceIds: [session.taskId],
                    submittingMessage: folderChanged
                      ? `Moving task to ${todoistGroupDisplayName(destinationGroup)}…`
                      : "Saving task position…",
                  },
                );
              }, TODOIST_KEYBOARD_MOVE_TOAST_DEBOUNCE_MS);
            }}
            onRefresh={() => refreshTodoist()}
            onOpenExtractedTriage={() => {
              startTaskTriage("extracted");
            }}
            onOpenPriorityReview={() => {
              if (taskTriage) { taskTriage.open("follow-up"); return; }
              triageAfterFollowUps.current = false;
              setTaskTriageMode("follow-up");
              setShowTaskTriage(true);
            }}
            onOpenNormalTriage={() => {
              startTaskTriage("normal");
            }}
            onRenameTask={renameSidebarTodoistTask}
            onRenameGroup={async (group, nextGroup) => {
              const previousCustomGroups = todoistCustomGroups;
              const nextCustomGroups = [
                ...todoistCustomGroups.filter((candidate) => candidate !== group),
                nextGroup,
              ].filter((candidate, index, groups) =>
                groups.findIndex((other) =>
                  other.toLocaleLowerCase() === candidate.toLocaleLowerCase()
                ) === index
              );
              const affectedTasks = visibleTodoistTasks.filter((task) =>
                calendarEventDetailsFromTodoistContent(task.content).group?.trim() === group,
              );
              setTodoistCustomGroups(nextCustomGroups);
              frontendStorage.setItem(
                TODOIST_CUSTOM_GROUPS_STORAGE_KEY,
                JSON.stringify(nextCustomGroups),
              );
              affectedTasks.forEach((task) => replaceLocalTodoistTask({
                ...task,
                content: todoistContentWithGroup(task.content, nextGroup),
              }));
              try {
                await Promise.all(affectedTasks.map((task) => updateTodoistTask(task.id, {
                  content: todoistContentWithGroup(task.content, nextGroup),
                  description: task.description,
                })));
              } catch (error) {
                setTodoistCustomGroups(previousCustomGroups);
                frontendStorage.setItem(
                  TODOIST_CUSTOM_GROUPS_STORAGE_KEY,
                  JSON.stringify(previousCustomGroups),
                );
                affectedTasks.forEach((task) => replaceLocalTodoistTask(task));
                toast.error(error instanceof Error ? error.message : "Folder could not be renamed");
                throw error;
              }
            }}
            onReorderTasks={async (orderedTaskIds) => {
              try {
                await reorderTodoistTasks(orderedTaskIds);
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Task order could not be saved");
                throw error;
              }
            }}
            onResizeTask={(task, durationMinutes) => updateSidebarTodoistTask(
              task,
              todoistContentWithDuration(task.content, durationMinutes),
              "Event duration could not be updated",
            )}
            onSelectionChange={setSelectedTodoistTaskIds}
            pixelsPerMinute={pixelsPerMinute}
            tasks={sidebarTasks}
            scheduledFollowUpCount={followUps.items.length}
            onManageFollowUps={() => { setShowFollowUpManager(true); void followUps.refresh().catch(() => undefined); }}
            followUpCount={followUps.due.length}
            onOpenFollowUps={() => void openFollowUpReview()}
            extractedTriageCount={taskTriage ? taskTriage.counts.extraction : extractedTasks.length}
            normalTriageCount={taskTriage ? taskTriage.counts.tasks : ungroupedTodoistTasks.length}
            priorityTriageCount={taskTriage?.counts.followUps}
          />
        ) : (
          <EventCreationSidebar
            openSelectedEventCalendarPicker={openSelectedEventCalendarPicker}
            selectedEventColorPickerFocusRequested={selectedEventColorPickerFocusRequested}
            selectedEventTitleFocusMode={selectedEventTitleFocusMode}
            key={creationDraft
              ? creationDraft.start.toISOString()
              : selectedEvents.length === 1
                ? `selected-${selectedEvents[0].id}`
                : `selected-${selectedEvents.length}`}
            calendarSources={calendars}
            calendars={writableCalendars}
            draft={creationDraft}
            onAddToTaskFolder={() => setFolderSelection(selectedEvents)}
            onBulkUpdateEvents={bulkUpdateEventDetails}
            onCancel={dismissCreationDraft}
            onCancelPendingCreation={cancelSelectedPendingEventCreation}
            onClearSelection={clearEventSelection}
            onCopySelection={copySelection}
            onCreate={createEvent}
            onCreateConference={createEventConference}
            onDeleteSelection={() => deleteEvents(selectedEvents)}
            onDuplicateSelection={() => duplicateEvents(selectedEvents)}
            onFollowUp={setFollowUpSource}
            selectedEventHasFollowUp={selectedEvents.length === 1 && followUps.items.some((item) => item.event.id === selectedEvents[0].id && item.event.calendarId === selectedEvents[0].calendarId)}
            onDraftPreviewChange={({ calendarId, title }) => {
              setCreationCalendarId(calendarId);
              setCreationPreviewTitle(title);
            }}
            onFocusWithinChange={setEventDetailsFocused}
            onFocusEvent={focusEventAfterEditing}
            onRemoveSelection={(eventId) => setSelected((current) => {
              const next = new Set(current);
              next.delete(eventId);
              return next;
            })}
            onCreateFromRecent={(entry) => {
              if (!creationDraft) return;
              const calendarId = writableCalendars.some(
                (calendar) => calendar.id === entry.calendarId,
              ) ? entry.calendarId : creationDraft.calendarId;
              const currentDurationMinutes = Math.max(
                0,
                Math.round(
                  (creationDraft.end.getTime() - creationDraft.start.getTime()) / 60_000,
                ),
              );
              const durationMinutes = recentEventPreviewDurationMinutes({
                allDay: creationDraft.allDay === true,
                currentDurationMinutes,
              });
              const nextDraft = {
                ...creationDraft,
                calendarId,
                end: new Date(creationDraft.start.getTime() + durationMinutes * 60_000),
              };
              createEvent(entry.title, calendarId, nextDraft);
            }}
            onRecentTitleUsed={recordRecentEventTitleUse}
            onRecentTitleRankingReset={resetRecentEventTitleRanking}
            onSelectedEventCalendarPickerClose={closeSelectedEventCalendarPicker}
            onSelectedEventCalendarPickerOpen={() => {
              setOpenSelectedEventCalendarPicker(true);
            }}
            onSelectedEventColorPickerAutoFocused={consumeSelectedEventColorPickerAutoFocus}
            onSelectedEventTitleAutoFocused={consumeSelectedEventTitleAutoFocus}
            onPreviewEvent={setEventDetailsPreview}
            onRespondToEvent={respondToEventInvitation}
            onUpdateEvent={updateEventDetails}
            selectedEvents={selectedEvents}
            recentTitles={recentEventTitles}
            selectedEventPendingCreation={selectedEvents.length === 1
              && pendingCreationEventIds.has(selectedEvents[0].id)}
            syncPausedEventIds={syncPausedEventIds}
          />
        )}
      </RightSidebar>
    </main>
  );
}
