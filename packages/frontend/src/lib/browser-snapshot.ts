// One replaceable record per origin. Never wait for browser storage on the network path.
type Row<T> = { scope: string; at: number; value: T };
export function browserSnapshot<T>(name: string) {
  async function access(scope: string, write?: Row<T> | null): Promise<T | undefined> {
    if (!scope || typeof indexedDB === "undefined") return;
    return new Promise<T | undefined>((resolve) => {
      const request = indexedDB.open(name, 1);
      let blocked = false;
      request.onupgradeneeded = () => request.result.createObjectStore("snapshot");
      request.onblocked = request.onerror = () => {
        blocked = true;
        resolve(undefined);
      };
      request.onsuccess = () => {
        const db = request.result;
        try {
          if (blocked) return;
          const tx = db.transaction("snapshot", write === undefined ? "readonly" : "readwrite");
          const store = tx.objectStore("snapshot");
          const get = store.get("current");
          let value: T | undefined;
          get.onsuccess = () => {
            const row = get.result as Row<T> | undefined;
            if (write === null) {
              if (row?.scope === scope) store.delete("current");
            } else if (write) {
              if (!row || !(row.at > write.at)) store.put(write, "current");
            } else if (
              row?.scope === scope &&
              row.at <= Date.now() &&
              Date.now() - row.at < 86400000
            ) {
              value = row.value;
            }
          };
          tx.oncomplete = () => resolve(value);
          tx.onabort = tx.onerror = () => resolve(undefined);
        } catch {
          resolve(undefined);
        } finally {
          db.close();
        }
      };
    }).catch(() => undefined);
  }
  return {
    read: (scope: string) => access(scope).catch(() => undefined),
    write: (scope: string, value: T, at: number) =>
      access(scope, { scope, value, at }).catch(() => undefined),
    remove: (scope: string) => access(scope, null).catch(() => undefined),
  };
}
