import { browserSnapshot } from "./browser-snapshot.js";
import type { TodoistTask, TodoistProject, TodoistSection } from "./todoist.js";

type TaskView = {
  tasks: TodoistTask[];
  projects: TodoistProject[];
  sections: TodoistSection[];
  bucketIds: string[];
  preferredProjectId: string;
  preferredSectionId: string;
};

const snapshots = browserSnapshot<TaskView>("unplan-task-view-v1");

// The embedded host uses a shared placeholder instead of an account credential.
// Its dedicated triage cache receives an account binding from the server.
export async function taskCacheScope(token: string) {
  if (!token || token === "server-managed") return "";
  try {
    const bytes = new TextEncoder().encode("unplan-task-view-v1:" + token);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  } catch { return ""; }
}

export const taskCache = {
  ...snapshots,
  async read(scope: string) {
    const value = await snapshots.read(scope);
    if (!value || !Array.isArray(value.tasks) || !Array.isArray(value.projects)
      || !Array.isArray(value.sections) || !Array.isArray(value.bucketIds)
      || typeof value.preferredProjectId !== "string" || typeof value.preferredSectionId !== "string"
      || !value.projects.every(p => typeof p?.id === "string" && typeof p.name === "string")
      || !value.sections.every(s => typeof s?.name === "string" && typeof s.projectId === "string")
      || !value.tasks.every(t => typeof t?.id === "string" && typeof t.content === "string"
        && typeof t.description === "string" && !t.optimistic && !t.source
        && value.bucketIds.includes(t.projectId))) return;
    return value;
  },
};
