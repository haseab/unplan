"use client";
import { taskCache, taskCacheScope } from "../lib/task-browser-cache.js";
import { useFrontendLifetimeCleanup } from "../lifetime.js";
import { frontendHost } from "../runtime.js";

import { frontendStorage } from "../runtime.js";


import { TASK_FOLDERS_CHANGED } from "../lib/task-folder-creation.js";

import * as React from "react";
import { useLocalTaskMigration } from "./use-local-task-migration.js";
import { withoutLocalMigrationDuplicates } from "../lib/local-task-migration.js";
import {
  applyTodoistTaskOrder,
  changedTodoistProjectOrders,
  closeTodoistTask,
  createTodoistProject,
  createTodoistTask,
  migrateLocalTodoistTask,
  deleteTodoistTask,
  loadTodoistDestinations,
  invalidateTodoistDestinations,
  loadTodoistTasks,
  insertTodoistTasksAtTarget,
  insertTodoistTaskAtIndex,
  resolveTodoistDestination,
  saveTodoistTaskOrder,
  TODOIST_PROJECT_STORAGE_KEY,
  TODOIST_SECTION_STORAGE_KEY,
  TODOIST_TOKEN_STORAGE_KEY,
  type TodoistProject,
  type TodoistSection,
  type TodoistTask,
  type TodoistTaskDropTarget,
  type CreateTodoistTaskInput,
  type UpdateTodoistTaskInput,
  updateTodoistTask,
} from "../lib/todoist.js";
import {
  isTodoistProjectAtCapacity,
  isTodoistProjectCapacityError,
  nextTodoistManagedBucketName,
  parseTodoistBucketProjectIds,
  resolveTodoistBucketProjectIds,
  TODOIST_BUCKET_PROJECT_IDS_STORAGE_KEY,
  todoistManagedBucketProjects,
} from "../lib/todoist-buckets.js";
import { LatestMutationQueue } from "../lib/mutation-queue.js";
import {
  isLocalTask,
  isLocalTaskId,
  LOCAL_TASKS_STORAGE_KEY,
  parseLocalTasks,
  serializeLocalTasks,
} from "../lib/local-tasks.js";
import { TodoistStagedTaskCoordinator } from "../lib/todoist-staged-task-coordinator.js";
import { TODOIST_DESTINATIONS_CACHE_MS } from "../lib/todoist-destinations-cache.js";
import { pendingOperations, reconcilePendingActionSyncProtection } from "../lib/pending-actions.js";

export type TodoistBucketSelectionRequest = {
  error: string | null;
  suggestedName: string;
};

type PendingBucketSelection = {
  reject: (error: Error) => void;
  resolve: (projectId: string) => void;
};

type TodoistOrderSave = {
  previousTasks: TodoistTask[] | null;
  tasks: TodoistTask[];
};

const todoistOrderErrorStatus = (error: unknown) =>
  typeof error === "object" && error !== null && "status" in error
    ? Number(error.status)
    : 0;

const todoistOrderRetryDelay = (error: unknown, attempt: number) => {
  const retryAfterMs = typeof error === "object" && error !== null && "retryAfterMs" in error
    ? Number(error.retryAfterMs)
    : 0;
  return Number.isFinite(retryAfterMs) && retryAfterMs > 0
    ? retryAfterMs
    : Math.min(750 * 2 ** (attempt - 1), 6_000);
};

export function useTodoist({
  syncProtectedTaskIds = new Set<string>(),
}: {
  syncProtectedTaskIds?: ReadonlySet<string>;
} = {}) {
  const [token, setToken] = React.useState("");
  const [tasks, setTasks] = React.useState<TodoistTask[]>([]);
  const [projects, setProjects] = React.useState<TodoistProject[]>([]);
  const [sections, setSections] = React.useState<TodoistSection[]>([]);
  const [preferredProjectId, setPreferredProjectId] = React.useState("");
  const [preferredSectionId, setPreferredSectionId] = React.useState("");
  const [bucketProjectIds, setBucketProjectIds] = React.useState<string[]>([]);
  const [bucketSelectionRequest, setBucketSelectionRequest] =
    React.useState<TodoistBucketSelectionRequest | null>(null);
  const [showingSnapshot, setShowingSnapshot] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const taskRefreshRef = React.useRef<{ token: string; promise: Promise<TodoistTask[]> } | null>(null);
  const taskLoadVersionRef = React.useRef(0);
  const taskLoadControllerRef = React.useRef<AbortController | null>(null);
  const syncProtectedTaskIdsRef = React.useRef(syncProtectedTaskIds);
  const protectedPendingTaskIdsRef = React.useRef<ReadonlySet<string>>(new Set());
  const tasksRef = React.useRef(tasks);
  const localTasksHydrated = React.useRef(false);
  const migrationTokenRef = React.useRef(token);
  React.useEffect(() => { migrationTokenRef.current = token; }, [token]);
  const projectsRef = React.useRef(projects);
  const bucketProjectIdsRef = React.useRef(bucketProjectIds);
  const preferredProjectIdRef = React.useRef(preferredProjectId);
  const preferredSectionIdRef = React.useRef(preferredSectionId);
  const pendingBucketSelectionRef = React.useRef<PendingBucketSelection | null>(null);
  const pendingCreatesByProjectRef = React.useRef(new Map<string, number>());
  const projectsKnownAtCapacityRef = React.useRef(new Set<string>());
  const bucketAllocationQueueRef = React.useRef<Promise<void>>(Promise.resolve());
  const bucketResolutionFailureRef = React.useRef<Error | null>(null);
  const saveTaskOrderRef = React.useRef<(save: TodoistOrderSave) => Promise<void>>(
    async () => undefined,
  );
  const taskOrderQueueRef = React.useRef<LatestMutationQueue<TodoistOrderSave> | null>(null);
  const stagedTaskCoordinatorRef = React.useRef<TodoistStagedTaskCoordinator<TodoistTask> | null>(null);
  if (!stagedTaskCoordinatorRef.current) {
    stagedTaskCoordinatorRef.current = new TodoistStagedTaskCoordinator<TodoistTask>();
  }
  if (!taskOrderQueueRef.current) {
    taskOrderQueueRef.current = new LatestMutationQueue<TodoistOrderSave>({
      debounceMs: 350,
      maxAttempts: 3,
      mergePending: (pending, next) => ({
        previousTasks: pending.previousTasks,
        tasks: next.tasks,
      }),
      retryDelayMs: todoistOrderRetryDelay,
      run: (save) => saveTaskOrderRef.current(save),
      shouldRetry: (error) => [429, 502, 503, 504].includes(todoistOrderErrorStatus(error)),
    });
  }

  useFrontendLifetimeCleanup(() => taskOrderQueueRef.current?.dispose());
  React.useEffect(() => () => {
    taskLoadControllerRef.current?.abort();
  }, []);

  React.useEffect(() => {
    syncProtectedTaskIdsRef.current = syncProtectedTaskIds;
  }, [syncProtectedTaskIds]);

  const hasProtectedPendingMutation = React.useCallback(() => {
    protectedPendingTaskIdsRef.current = reconcilePendingActionSyncProtection(
      pendingOperations.getSyncSnapshot(),
      syncProtectedTaskIdsRef.current,
      protectedPendingTaskIdsRef.current,
    );
    return protectedPendingTaskIdsRef.current.size > 0;
  }, []);

  React.useEffect(() => pendingOperations.subscribeSync(() => {
    if (!hasProtectedPendingMutation()) return;
    const controller = taskLoadControllerRef.current;
    if (!controller) return;
    taskLoadVersionRef.current += 1;
    taskLoadControllerRef.current = null;
    controller.abort();
    setLoading(false);
    console.debug(
      "[TODOIST:SYNC-PROTECTION]",
      "Cancelled task sync because a selected task has a pending mutation",
      { taskIds: [...protectedPendingTaskIdsRef.current] },
    );
  }), [hasProtectedPendingMutation]);

  React.useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const storeLocalTasks = React.useCallback((nextTasks: TodoistTask[]) => {
    frontendStorage.setItem(
      LOCAL_TASKS_STORAGE_KEY,
      serializeLocalTasks(nextTasks),
    );
  }, []);

  React.useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  React.useEffect(() => {
    bucketProjectIdsRef.current = bucketProjectIds;
  }, [bucketProjectIds]);

  React.useEffect(() => {
    preferredProjectIdRef.current = preferredProjectId;
  }, [preferredProjectId]);

  React.useEffect(() => {
    preferredSectionIdRef.current = preferredSectionId;
  }, [preferredSectionId]);

  const storeBucketProjectIds = React.useCallback((projectIds: string[]) => {
    const nextIds = Array.from(new Set(projectIds));
    bucketProjectIdsRef.current = nextIds;
    setBucketProjectIds(nextIds);
    frontendStorage.setItem(
      TODOIST_BUCKET_PROJECT_IDS_STORAGE_KEY,
      JSON.stringify(nextIds),
    );
    return nextIds;
  }, []);

  const mergeLoadedTasks = React.useCallback((
    loadedProjectIds: Iterable<string>,
    loadedTasks: TodoistTask[],
  ) => {
    const projectIds = new Set(loadedProjectIds);
    const loadedIds = new Set(loadedTasks.map(({ id }) => id));
    const nextTasks = [
      ...tasksRef.current.filter((task) =>
        !projectIds.has(task.projectId)
        || (task.optimistic && !loadedIds.has(task.id))
      ),
      ...loadedTasks,
    ];
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    return nextTasks;
  }, []);

  const loadTasks = React.useCallback(async (candidateToken?: string) => {
    const activeToken = candidateToken ?? token;
    if (!activeToken) {
      taskLoadVersionRef.current += 1;
      const localTasks = tasksRef.current.filter(isLocalTask);
      tasksRef.current = localTasks;
      projectsRef.current = [];
      bucketProjectIdsRef.current = [];
      setTasks(localTasks);
      setProjects([]);
      setSections([]);
      setBucketProjectIds([]);
      setLoading(false);
      return [];
    }
    if (hasProtectedPendingMutation()) {
      console.debug(
        "[TODOIST:SYNC-PROTECTION]",
        "Skipped task sync because a selected task has a pending mutation",
        { taskIds: [...protectedPendingTaskIdsRef.current] },
      );
      return tasksRef.current;
    }
    taskLoadControllerRef.current?.abort();
    const controller = new AbortController();
    taskLoadControllerRef.current = controller;
    const loadVersion = ++taskLoadVersionRef.current;
    setLoading(true);
    setError(null);
    const started = Date.now();
    const scope = taskCacheScope(activeToken);
    let settled = false;
    if (activeToken === token && !projectsRef.current.length && tasksRef.current.every(isLocalTask)) {
      void scope.then(taskCache.read).then((cached) => {
        if (!cached || settled || controller.signal.aborted || loadVersion !== taskLoadVersionRef.current
          || !tasksRef.current.every(isLocalTask) || hasProtectedPendingMutation()
          || frontendStorage.getItem(TODOIST_TOKEN_STORAGE_KEY)?.trim() !== activeToken
          || cached.preferredProjectId !== (frontendStorage.getItem(TODOIST_PROJECT_STORAGE_KEY) ?? "")
          || cached.preferredSectionId !== (frontendStorage.getItem(TODOIST_SECTION_STORAGE_KEY) ?? "")
          || JSON.stringify(cached.bucketIds) !== JSON.stringify(parseTodoistBucketProjectIds(
            frontendStorage.getItem(TODOIST_BUCKET_PROJECT_IDS_STORAGE_KEY)))) return;
        const visible = withoutLocalMigrationDuplicates([...tasksRef.current, ...cached.tasks]);
        tasksRef.current = visible;
        setTasks(visible);
        setProjects(cached.projects);
        setSections(cached.sections);
        setBucketProjectIds(cached.bucketIds);
        setShowingSnapshot(true);
      }).catch(() => undefined);
    }
    try {
      const destinations = await loadTodoistDestinations(activeToken, controller.signal);
      const storedProjectId = frontendStorage.getItem(TODOIST_PROJECT_STORAGE_KEY) ?? "";
      const storedSectionId = frontendStorage.getItem(TODOIST_SECTION_STORAGE_KEY) ?? "";
      const { projectId: nextProjectId, sectionId: nextSectionId } = resolveTodoistDestination(
        destinations.projects,
        destinations.sections,
        storedProjectId,
        storedSectionId,
      );
      const storedBucketIds = parseTodoistBucketProjectIds(
        frontendStorage.getItem(TODOIST_BUCKET_PROJECT_IDS_STORAGE_KEY),
      );
      const nextBucketProjectIds = resolveTodoistBucketProjectIds({
        preferredProjectId: nextProjectId,
        projects: destinations.projects,
        storedProjectIds: storedBucketIds,
      });
      const nextTasks = (await Promise.all(
        nextBucketProjectIds.map((projectId) =>
          loadTodoistTasks(activeToken, projectId, controller.signal)
        ),
      )).flat();
      if (
        loadVersion !== taskLoadVersionRef.current
        || hasProtectedPendingMutation()
      ) return nextTasks;
      settled = true;
      setShowingSnapshot(false);
      void scope.then(key => {
        if (loadVersion === taskLoadVersionRef.current && !controller.signal.aborted)
          return taskCache.write(key, {
            tasks: nextTasks, projects: destinations.projects, sections: destinations.sections,
            bucketIds: nextBucketProjectIds, preferredProjectId: nextProjectId, preferredSectionId: nextSectionId,
          }, started);
      });
      const localTasks = tasksRef.current.filter(isLocalTask);
      const optimisticTasks = tasksRef.current.filter(
        (task) => task.optimistic && nextBucketProjectIds.includes(task.projectId),
      );
      const mergedTasks = withoutLocalMigrationDuplicates([
        ...localTasks,
        ...optimisticTasks,
        ...nextTasks.filter((task) => !optimisticTasks.some(({ id }) => id === task.id)),
      ]);
      tasksRef.current = mergedTasks;
      projectsRef.current = destinations.projects;
      preferredProjectIdRef.current = nextProjectId;
      preferredSectionIdRef.current = nextSectionId;
      setTasks(mergedTasks);
      setProjects(destinations.projects);
      setSections(destinations.sections);
      setPreferredProjectId(nextProjectId);
      setPreferredSectionId(nextSectionId);
      storeBucketProjectIds(nextBucketProjectIds);
      if (nextProjectId) frontendStorage.setItem(TODOIST_PROJECT_STORAGE_KEY, nextProjectId);
      else frontendStorage.removeItem(TODOIST_PROJECT_STORAGE_KEY);
      if (nextSectionId) frontendStorage.setItem(TODOIST_SECTION_STORAGE_KEY, nextSectionId);
      else frontendStorage.removeItem(TODOIST_SECTION_STORAGE_KEY);
      return nextTasks;
    } catch (caught) {
      if (loadVersion !== taskLoadVersionRef.current) return [];
      if (caught instanceof DOMException && caught.name === "AbortError") return [];
      if ([401, 403].includes(todoistOrderErrorStatus(caught))) {
        settled = true;
        void scope.then(taskCache.remove);
        if (activeToken === token) {
          setShowingSnapshot(false);
          tasksRef.current = tasksRef.current.filter(isLocalTask);
          setTasks(tasksRef.current);
          setProjects([]);
          setSections([]);
          setBucketProjectIds([]);
        }
      }
      const message = caught instanceof Error ? caught.message : "Todoist could not be loaded";
      setError(message);
      throw caught;
    } finally {
      if (taskLoadControllerRef.current === controller) {
        taskLoadControllerRef.current = null;
      }
      if (loadVersion === taskLoadVersionRef.current) setLoading(false);
    }
  }, [hasProtectedPendingMutation, storeBucketProjectIds, token]);

  // Focus, visibility, and calendar reconciliation can all request the same
  // refresh. Join it instead of aborting and restarting every project import.
  const refresh = React.useCallback((candidateToken?: string) => {
    const activeToken = candidateToken ?? token;
    const current = taskRefreshRef.current;
    if (current?.token === activeToken) return current.promise;
    const flight = { token: activeToken, promise: loadTasks(candidateToken) };
    flight.promise = flight.promise.finally(() => {
      if (taskRefreshRef.current === flight) taskRefreshRef.current = null;
    });
    taskRefreshRef.current = flight;
    return flight.promise;
  }, [loadTasks, token]);


  React.useEffect(() => {
    if (localTasksHydrated.current) return;
    const frame = window.requestAnimationFrame(() => {
      localTasksHydrated.current = true;
      const localTasks = parseLocalTasks(
        frontendStorage.getItem(LOCAL_TASKS_STORAGE_KEY),
      );
      const nextTasks = [
        ...localTasks,
        ...tasksRef.current.filter((task) => !isLocalTask(task)),
      ];
      tasksRef.current = nextTasks;
      setTasks(nextTasks);
      setToken(
        frontendHost().serverManagedAuth ? "server-managed" : frontendStorage.getItem(TODOIST_TOKEN_STORAGE_KEY)?.trim() ?? "",
      );
      setPreferredProjectId(
        frontendStorage.getItem(TODOIST_PROJECT_STORAGE_KEY) ?? "",
      );
      setPreferredSectionId(
        frontendStorage.getItem(TODOIST_SECTION_STORAGE_KEY) ?? "",
      );
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  React.useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => void refresh(token).catch(() => undefined), 0);
    return () => window.clearTimeout(timer);
  }, [refresh, token]);

  React.useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      invalidateTodoistDestinations(token);
      void loadTodoistDestinations(token, controller.signal).then((destinations) => {
        if (controller.signal.aborted) return;
        projectsRef.current = destinations.projects;
        setProjects(destinations.projects);
        setSections(destinations.sections);
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.warn("[TODOIST:METADATA] Background refresh failed", error);
        }
      });
    }, TODOIST_DESTINATIONS_CACHE_MS);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [token]);

  const saveToken = React.useCallback(async (candidate: string) => {
    const normalized = frontendHost().serverManagedAuth ? "server-managed" : candidate.trim();
    if (!normalized) throw new Error("Enter a Todoist API token");
    const nextTasks = await refresh(normalized);
    frontendStorage.setItem(TODOIST_TOKEN_STORAGE_KEY, normalized);
    setToken(normalized);
    return nextTasks;
  }, [refresh]);

  const disconnect = React.useCallback(() => {
    void taskCacheScope(token).then(taskCache.remove);
    setShowingSnapshot(false);
    invalidateTodoistDestinations(token);
    taskLoadVersionRef.current += 1;
    taskLoadControllerRef.current?.abort();
    taskLoadControllerRef.current = null;
    pendingBucketSelectionRef.current?.reject(new Error("Todoist was disconnected"));
    pendingBucketSelectionRef.current = null;
    setBucketSelectionRequest(null);
    frontendStorage.removeItem(TODOIST_TOKEN_STORAGE_KEY);
    frontendStorage.removeItem(TODOIST_PROJECT_STORAGE_KEY);
    frontendStorage.removeItem(TODOIST_SECTION_STORAGE_KEY);
    frontendStorage.removeItem(TODOIST_BUCKET_PROJECT_IDS_STORAGE_KEY);
    setToken("");
    const localTasks = tasksRef.current.filter(isLocalTask);
    setTasks(localTasks);
    setProjects([]);
    setSections([]);
    setPreferredProjectId("");
    setPreferredSectionId("");
    setBucketProjectIds([]);
    tasksRef.current = localTasks;
    projectsRef.current = [];
    bucketProjectIdsRef.current = [];
    preferredProjectIdRef.current = "";
    preferredSectionIdRef.current = "";
    pendingCreatesByProjectRef.current.clear();
    projectsKnownAtCapacityRef.current.clear();
    bucketResolutionFailureRef.current = null;
    setError(null);
  }, [token]);

  const activateBucketProject = React.useCallback((projectId: string) => {
    preferredProjectIdRef.current = projectId;
    preferredSectionIdRef.current = "";
    setPreferredProjectId(projectId);
    setPreferredSectionId("");
    frontendStorage.setItem(TODOIST_PROJECT_STORAGE_KEY, projectId);
    frontendStorage.removeItem(TODOIST_SECTION_STORAGE_KEY);
  }, []);

  const registerBucketProject = React.useCallback(({
    loadedTasks,
    makeActive,
    project,
  }: {
    loadedTasks: TodoistTask[];
    makeActive: boolean;
    project: TodoistProject;
  }) => {
    if (!projectsRef.current.some(({ id }) => id === project.id)) {
      projectsRef.current = [...projectsRef.current, project];
      setProjects(projectsRef.current);
    }
    storeBucketProjectIds([...bucketProjectIdsRef.current, project.id]);
    mergeLoadedTasks([project.id], loadedTasks);
    if (makeActive) activateBucketProject(project.id);
    return project.id;
  }, [activateBucketProject, mergeLoadedTasks, storeBucketProjectIds]);

  const requestBucketSelection = React.useCallback((suggestedName: string) => {
    if (pendingBucketSelectionRef.current) {
      return Promise.reject(new Error("Choose the next Todoist storage project"));
    }
    setBucketSelectionRequest({ error: null, suggestedName });
    return new Promise<string>((resolve, reject) => {
      pendingBucketSelectionRef.current = { reject, resolve };
    });
  }, []);

  const chooseBucketProject = React.useCallback(async (projectId: string) => {
    const pending = pendingBucketSelectionRef.current;
    const project = projectsRef.current.find(({ id }) => id === projectId);
    if (!pending || !project) return;
    setBucketSelectionRequest((current) => current
      ? { ...current, error: null }
      : current);
    try {
      const loadedTasks = await loadTodoistTasks(token, project.id);
      if (isTodoistProjectAtCapacity(loadedTasks, project.id)) {
        setBucketSelectionRequest((current) => current
          ? { ...current, error: `${project.name} already has 300 active tasks.` }
          : current);
        return;
      }
      registerBucketProject({ loadedTasks, makeActive: true, project });
      bucketResolutionFailureRef.current = null;
      pendingBucketSelectionRef.current = null;
      setBucketSelectionRequest(null);
      pending.resolve(project.id);
    } catch (caught) {
      setBucketSelectionRequest((current) => current
        ? {
            ...current,
            error: caught instanceof Error
              ? caught.message
              : "That Todoist project could not be checked",
          }
        : current);
    }
  }, [registerBucketProject, token]);

  const cancelBucketSelection = React.useCallback(() => {
    const pending = pendingBucketSelectionRef.current;
    const error = new Error("Choose a Todoist project before creating more tasks");
    pendingBucketSelectionRef.current = null;
    bucketResolutionFailureRef.current = error;
    setBucketSelectionRequest(null);
    pending?.reject(error);
  }, []);

  const resolveNextBucketProject = React.useCallback(async () => {
    const registeredIds = new Set(bucketProjectIdsRef.current);
    const existingCandidates = todoistManagedBucketProjects(projectsRef.current)
      .map(({ project }) => project)
      .filter(({ id }) => !registeredIds.has(id));

    for (const project of existingCandidates) {
      const loadedTasks = await loadTodoistTasks(token, project.id);
      const full = isTodoistProjectAtCapacity(loadedTasks, project.id);
      registerBucketProject({ loadedTasks, makeActive: !full, project });
      if (!full) return project.id;
      projectsKnownAtCapacityRef.current.add(project.id);
    }

    const suggestedName = nextTodoistManagedBucketName(projectsRef.current);
    try {
      const project = await createTodoistProject(token, suggestedName);
      return registerBucketProject({ loadedTasks: [], makeActive: true, project });
    } catch (caught) {
      console.warn("[TODOIST:BUCKET] Automatic bucket creation failed", {
        error: caught instanceof Error ? caught.message : String(caught),
        suggestedName,
      });
      return requestBucketSelection(suggestedName);
    }
  }, [registerBucketProject, requestBucketSelection, token]);

  const allocateBucketProject = React.useCallback(async () => {
    let releaseQueue!: () => void;
    const previousAllocation = bucketAllocationQueueRef.current;
    bucketAllocationQueueRef.current = new Promise<void>((resolve) => {
      releaseQueue = resolve;
    });
    await previousAllocation;
    try {
      if (bucketResolutionFailureRef.current) {
        throw bucketResolutionFailureRef.current;
      }
      let projectId = preferredProjectIdRef.current;
      while (
        !projectId
        || projectsKnownAtCapacityRef.current.has(projectId)
        || isTodoistProjectAtCapacity(
          tasksRef.current,
          projectId,
          pendingCreatesByProjectRef.current.get(projectId) ?? 0,
        )
      ) {
        if (projectId) projectsKnownAtCapacityRef.current.add(projectId);
        const reusableProjectId = bucketProjectIdsRef.current.toReversed().find((candidateId) =>
          candidateId !== projectId
          && !projectsKnownAtCapacityRef.current.has(candidateId)
          && !isTodoistProjectAtCapacity(
            tasksRef.current,
            candidateId,
            pendingCreatesByProjectRef.current.get(candidateId) ?? 0,
          )
        );
        if (reusableProjectId) {
          activateBucketProject(reusableProjectId);
          projectId = reusableProjectId;
        } else {
          projectId = await resolveNextBucketProject();
        }
      }
      pendingCreatesByProjectRef.current.set(
        projectId,
        (pendingCreatesByProjectRef.current.get(projectId) ?? 0) + 1,
      );
      return projectId;
    } finally {
      releaseQueue();
    }
  }, [activateBucketProject, resolveNextBucketProject]);

  const releaseBucketReservation = React.useCallback((projectId: string) => {
    const nextCount = (pendingCreatesByProjectRef.current.get(projectId) ?? 1) - 1;
    if (nextCount > 0) pendingCreatesByProjectRef.current.set(projectId, nextCount);
    else pendingCreatesByProjectRef.current.delete(projectId);
  }, []);

  const createTaskInBucket = React.useCallback(async (input: CreateTodoistTaskInput, localTask?: TodoistTask) => {
    if (!token) throw new Error("Connect Todoist in Settings first");
    while (true) {
      const projectId = await allocateBucketProject();
      const sectionId = projectId === preferredProjectIdRef.current
        ? preferredSectionIdRef.current
        : "";
      try {
        const destination = { ...input, projectId, ...(sectionId ? { sectionId } : {}) };
        return localTask
          ? await migrateLocalTodoistTask(token, localTask, destination)
          : await createTodoistTask(token, destination);
      } catch (caught) {
        if (!isTodoistProjectCapacityError(caught)) throw caught;
        projectsKnownAtCapacityRef.current.add(projectId);
        console.warn("[TODOIST:BUCKET] Provider reported a full project", { projectId });
      } finally {
        releaseBucketReservation(projectId);
      }
    }
  }, [allocateBucketProject, releaseBucketReservation, token]);

  const migrateLocalTask = React.useCallback(async (task: TodoistTask) => {
    const remote = await createTaskInBucket({
      content: task.content, description: task.description,
      ...(task.due?.datetime ? { dueDatetime: task.due.datetime } : {}),
    }, task);
    if (migrationTokenRef.current !== token) return;
    const current = tasksRef.current.find(({ id }) => id === task.id);
    if (!current) {
      // It was removed while uploading. Keep it out of the active Todoist list too.
      await closeTodoistTask(token, remote.id);
      return;
    }
    // Retry a changed or still-pending local record with the same provider command ID.
    // The server's revision marker distinguishes local edits from a legitimate cron refresh.
    if (current.content !== task.content || current.description !== task.description
      || pendingOperations.protectedResourceIds().includes(task.id)) return;
    // An older read must not replace this newly confirmed upload with a stale list.
    if (taskLoadControllerRef.current) {
      taskLoadVersionRef.current += 1;
      taskLoadControllerRef.current.abort();
      taskLoadControllerRef.current = null;
      setLoading(false);
    }
    const next = tasksRef.current.filter(({ id }) => id !== remote.id)
      .map((candidate) => candidate.id === task.id ? remote : candidate);
    tasksRef.current = next;
    setTasks(next);
    storeLocalTasks(next);
    setError((current) => current?.startsWith("Some older tasks are not synced") ? null : current);
    console.info("[TODOIST:LOCAL-MIGRATION] Task uploaded", { localId: task.id, taskId: remote.id });
  }, [createTaskInBucket, storeLocalTasks, token]);
  const localMigrationError = React.useCallback((error: unknown) => {
    console.warn("[TODOIST:LOCAL-MIGRATION]", error instanceof Error ? error.message : "Upload failed");
    setError("Some older tasks are not synced to Todoist yet. They are kept safely in this browser and will retry.");
  }, []);
  useLocalTaskMigration({
    ready: Boolean(token) && !loading && !showingSnapshot && projects.length > 0,
    tasks,
    migrate: migrateLocalTask,
    onError: localMigrationError,
  });

  const addTask = React.useCallback(async (input: {
    content: string;
    description?: string;
    dueDatetime?: string;
  }) => {
    bucketResolutionFailureRef.current = null;
    const task = await createTaskInBucket(input);
    const nextTasks = [task, ...tasksRef.current];
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    return task;
  }, [createTaskInBucket]);

  const stageTasks = React.useCallback((
    inputs: CreateTodoistTaskInput[],
    placement?: TodoistTaskDropTarget,
  ) => {
    if (!token) throw new Error("Connect Todoist in Settings first");
    bucketResolutionFailureRef.current = null;
    const stagedTasks = inputs.map((input): TodoistTask => {
      const dueDatetime = input.dueDatetime?.trim();
      return {
        id: `optimistic-${crypto.randomUUID()}`,
        content: input.content,
        description: input.description ?? "",
        optimistic: true,
        priority: 1,
        projectId: preferredProjectId,
        due: dueDatetime ? {
          date: dueDatetime.slice(0, 10),
          datetime: dueDatetime,
          recurring: false,
          string: dueDatetime,
        } : null,
      };
    });
    const nextTasks = insertTodoistTasksAtTarget(
      tasksRef.current,
      stagedTasks,
      placement,
    );
    stagedTaskCoordinatorRef.current!.stage(stagedTasks.map(({ id }) => id));
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    return stagedTasks;
  }, [preferredProjectId, token]);

  const stageTask = React.useCallback((input: CreateTodoistTaskInput) =>
    stageTasks([input])[0]!, [stageTasks]);

  const commitStagedTask = React.useCallback(async (
    stagedTaskId: string,
    input: CreateTodoistTaskInput,
  ) => {
    if (!token) throw new Error("Connect Todoist in Settings first");
    return stagedTaskCoordinatorRef.current!.commit(stagedTaskId, {
      cleanupCreated: async (task) => {
        console.debug("[BUG:TODOIST-DUPLICATE-RACE] [TODOIST:CREATE] cleaning up cancelled create", {
          stagedTaskId,
          taskId: task.id,
        });
        await deleteTodoistTask(token, task.id);
      },
      commitLocal: (task) => {
        const nextTasks = tasksRef.current.map((candidate) =>
          candidate.id === stagedTaskId ? task : candidate,
        );
        tasksRef.current = nextTasks;
        setTasks(nextTasks);
      },
      create: () => createTaskInBucket(input),
      isPresent: () => tasksRef.current.some(({ id }) => id === stagedTaskId),
    });
  }, [createTaskInBucket, token]);

  const removeLocalTasks = React.useCallback((taskIds: Iterable<string>) => {
    const ids = new Set(taskIds);
    ids.forEach((taskId) => {
      if (stagedTaskCoordinatorRef.current!.cancel(taskId) !== undefined) {
        console.debug("[BUG:TODOIST-DUPLICATE-RACE] [TODOIST:CREATE] cancelled staged task", {
          taskId,
        });
      }
    });
    const nextTasks = tasksRef.current.filter(({ id }) => !ids.has(id));
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    storeLocalTasks(nextTasks);
  }, [storeLocalTasks]);

  const replaceLocalTask = React.useCallback((task: TodoistTask, placement: "end" | "start" = "start") => {
    const existingIndex = tasksRef.current.findIndex(({ id }) => id === task.id);
    const nextTasks = existingIndex >= 0
      ? tasksRef.current.map((candidate) => candidate.id === task.id ? task : candidate)
      : placement === "end"
        ? [...tasksRef.current, task]
        : [task, ...tasksRef.current];
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    storeLocalTasks(nextTasks);
  }, [storeLocalTasks]);

  const insertLocalTaskAt = React.useCallback((task: TodoistTask, index: number) => {
    const nextTasks = insertTodoistTaskAtIndex(tasksRef.current, task, index);
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    storeLocalTasks(nextTasks);
  }, [storeLocalTasks]);

  const setDestination = React.useCallback((projectId: string, sectionId = "") => {
    const projectChanged = projectId !== preferredProjectId;
    const normalizedSectionId = sections.some(
      (section) => section.id === sectionId && section.projectId === projectId,
    ) ? sectionId : "";
    setPreferredProjectId(projectId);
    setPreferredSectionId(normalizedSectionId);
    preferredProjectIdRef.current = projectId;
    preferredSectionIdRef.current = normalizedSectionId;
    if (projectId) frontendStorage.setItem(TODOIST_PROJECT_STORAGE_KEY, projectId);
    else frontendStorage.removeItem(TODOIST_PROJECT_STORAGE_KEY);
    if (normalizedSectionId) frontendStorage.setItem(TODOIST_SECTION_STORAGE_KEY, normalizedSectionId);
    else frontendStorage.removeItem(TODOIST_SECTION_STORAGE_KEY);
    window.dispatchEvent(new Event(TASK_FOLDERS_CHANGED));
    if (!projectChanged) return;
    storeBucketProjectIds([...bucketProjectIdsRef.current, projectId]);
    const loadVersion = ++taskLoadVersionRef.current;
    if (!token || !projectId) {
      setLoading(false);
      return;
    }
    if (hasProtectedPendingMutation()) {
      setLoading(false);
      return;
    }
    taskLoadControllerRef.current?.abort();
    const controller = new AbortController();
    taskLoadControllerRef.current = controller;
    setLoading(true);
    setError(null);
    void loadTodoistTasks(token, projectId, controller.signal)
      .then((nextTasks) => {
        if (loadVersion === taskLoadVersionRef.current) {
          mergeLoadedTasks([projectId], nextTasks);
        }
      })
      .catch((caught) => {
        if (loadVersion !== taskLoadVersionRef.current) return;
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        setError(caught instanceof Error ? caught.message : "Todoist could not be loaded");
      })
      .finally(() => {
        if (taskLoadControllerRef.current === controller) {
          taskLoadControllerRef.current = null;
        }
        if (loadVersion === taskLoadVersionRef.current) setLoading(false);
      });
  }, [hasProtectedPendingMutation, mergeLoadedTasks, preferredProjectId, sections, storeBucketProjectIds, token]);

  const completeTask = React.useCallback(async (taskId: string) => {
    if (isLocalTaskId(taskId)) {
      const nextTasks = tasksRef.current.filter((task) => task.id !== taskId);
      tasksRef.current = nextTasks;
      setTasks(nextTasks);
      storeLocalTasks(nextTasks);
      return;
    }
    if (!token) throw new Error("Connect Todoist in Settings first");
    await closeTodoistTask(token, taskId);
    setTasks((current) => current.filter((task) => task.id !== taskId));
  }, [storeLocalTasks, token]);

  const updateTask = React.useCallback(async (
    taskId: string,
    input: UpdateTodoistTaskInput,
  ) => {
    if (isLocalTaskId(taskId)) {
      const nextTasks = tasksRef.current.map((candidate) =>
        candidate.id === taskId ? { ...candidate, ...input, optimistic: false } : candidate,
      );
      tasksRef.current = nextTasks;
      setTasks(nextTasks);
      storeLocalTasks(nextTasks);
      return nextTasks.find((task) => task.id === taskId)!;
    }
    if (!token) throw new Error("Connect Todoist in Settings first");
    const task = await updateTodoistTask(token, taskId, input);
    const nextTasks = tasksRef.current.map((candidate) =>
      candidate.id === taskId ? task : candidate,
    );
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    return task;
  }, [storeLocalTasks, token]);

  const saveTaskOrderByProject = React.useCallback(async ({
    previousTasks,
    tasks: orderedTasks,
  }: TodoistOrderSave) => {
    const changedOrders = changedTodoistProjectOrders(
      previousTasks ?? [],
      orderedTasks,
    );
    console.debug("[BUG:TODOIST-REORDER-RANGE]", "[TODOIST:REORDER] computed diff", {
      projects: changedOrders.map(({ items, projectId }) => ({
        firstChildOrder: items[0]?.childOrder ?? null,
        itemCount: items.length,
        items,
        lastChildOrder: items.at(-1)?.childOrder ?? null,
        projectId,
      })),
      totalItemCount: changedOrders.reduce((total, { items }) => total + items.length, 0),
    });
    await Promise.all(
      changedOrders.map(({ items }) => saveTodoistTaskOrder(token, items)),
    );
  }, [token]);
  saveTaskOrderRef.current = saveTaskOrderByProject;

  const reorderTasks = React.useCallback(async (orderedTaskIds: string[]) => {
    const previousTasks = tasksRef.current;
    const reorderedTasks = applyTodoistTaskOrder(previousTasks, orderedTaskIds);
    console.debug("[BUG:SIDEBAR-REORDER]", "store:optimistic-order", {
      orderedTaskIds,
      previousTaskIds: previousTasks.map(({ id }) => id),
      reorderedTaskIds: reorderedTasks.map(({ id }) => id),
    });
    tasksRef.current = reorderedTasks;
    setTasks(reorderedTasks);
    storeLocalTasks(reorderedTasks);
    setError(null);
    try {
      const changedOrders = changedTodoistProjectOrders(previousTasks, reorderedTasks);
      if (token && changedOrders.length) {
        await taskOrderQueueRef.current!.enqueue({
          previousTasks,
          tasks: reorderedTasks,
        });
      }
      console.debug("[BUG:SIDEBAR-REORDER]", "store:persisted-order", {
        reorderedTaskIds: reorderedTasks.map(({ id }) => id),
      });
    } catch (caught) {
      if (tasksRef.current === reorderedTasks) {
        console.warn("[BUG:SIDEBAR-REORDER]", "store:rollback-order", {
          previousTaskIds: previousTasks.map(({ id }) => id),
          reorderedTaskIds: reorderedTasks.map(({ id }) => id),
        });
        tasksRef.current = previousTasks;
        setTasks(previousTasks);
      }
      const message = caught instanceof Error
        ? caught.message
        : "Todoist could not save the task order";
      console.warn("[BUG:SIDEBAR-REORDER]", "store:persist-failed", caught);
      setError(message);
      throw caught;
    }
  }, [storeLocalTasks, token]);

  const reorderLocalTasks = React.useCallback((orderedTaskIds: string[]) => {
    const reorderedTasks = applyTodoistTaskOrder(tasksRef.current, orderedTaskIds);
    tasksRef.current = reorderedTasks;
    setTasks(reorderedTasks);
    storeLocalTasks(reorderedTasks);
  }, [storeLocalTasks]);

  const persistTaskOrder = React.useCallback(async (previousTaskIds?: string[]) => {
    if (!token) return;
    const previousTasks = previousTaskIds
      ? applyTodoistTaskOrder(tasksRef.current, previousTaskIds)
      : null;
    await taskOrderQueueRef.current!.enqueue({
      previousTasks,
      tasks: tasksRef.current,
    });
  }, [token]);

  const deleteTask = React.useCallback(async (taskId: string) => {
    if (isLocalTaskId(taskId)) {
      const nextTasks = tasksRef.current.filter((task) => task.id !== taskId);
      tasksRef.current = nextTasks;
      setTasks(nextTasks);
      storeLocalTasks(nextTasks);
      return;
    }
    if (!token) throw new Error("Connect Todoist in Settings first");
    const stagedCommit = stagedTaskCoordinatorRef.current!.cancel(taskId);
    if (stagedCommit !== undefined) {
      const committedTask = await stagedCommit;
      if (!committedTask) return;
      await deleteTodoistTask(token, committedTask.id);
      const nextTasks = tasksRef.current.filter(({ id }) => id !== committedTask.id);
      tasksRef.current = nextTasks;
      setTasks(nextTasks);
      return;
    }
    await deleteTodoistTask(token, taskId);
  }, [storeLocalTasks, token]);
  return {
    addTask,
    bucketProjectIds,
    bucketSelectionRequest,
    cancelBucketSelection,
    chooseBucketProject,
    commitStagedTask,
    completeTask,
    connected: Boolean(token),
    deleteTask,
    disconnect,
    error,
    insertLocalTaskAt,
    loading: loading && !showingSnapshot,
    preferredProjectId,
    preferredSectionId,
    projects,
    refresh,
    removeLocalTasks,
    replaceLocalTask,
    reorderLocalTasks,
    reorderTasks,
    persistTaskOrder,
    saveToken,
    sections,
    setDestination,
    stageTask,
    stageTasks,
    tasks,
    token,
    updateTask,
  };
}
