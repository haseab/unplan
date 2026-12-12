/** Rollbacks always restore data. Only an explicit Undo may restore the view. */
export type TaskTriageRestoreReason = "undo" | "failure";
export type TaskTriageRestore = (reason?: TaskTriageRestoreReason) => void;
export function taskTriageRestoration(restoreData: () => void, restoreReview?: TaskTriageRestore) {
  return {
    undo: () => { restoreData(); restoreReview?.("undo"); },
    failure: () => { restoreData(); restoreReview?.("failure"); },
  };
}

/** Share reads for one connection/source; an old flight cannot clear a new one. */
export function createTriageReadGate<T>() {
  let current: { key: string; promise: Promise<T> } | undefined;
  return (key: string, read: () => Promise<T>): Promise<T> => {
    if (current?.key === key) return current.promise;
    const flight = { key, promise: Promise.resolve().then(read) };
    flight.promise = flight.promise.finally(() => { if (current === flight) current = undefined; });
    current = flight;
    return flight.promise;
  };
}

/** Apply rollback locally even if the host has since navigated away. */
export function restoreTaskReview(
  reason: TaskTriageRestoreReason,
  restoreCard: TaskTriageRestore | undefined,
  returnToReview: () => void,
) {
  restoreCard?.(reason);
  if (reason === "undo") returnToReview();
}
