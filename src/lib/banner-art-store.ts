// Banner images chosen before sign-in wait in this browser. They survive the
// round trip to Google, and are only uploaded once their owner goes to pay.
type Slot = "desktop" | "mobile";
const STORE = "art";

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open("startupbar-banner", 1);
      open.onupgradeneeded = () => { open.result.createObjectStore(STORE); };
      open.onerror = () => resolve(undefined);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction(STORE, mode);
          const request = work(tx.objectStore(STORE));
          tx.oncomplete = () => { resolve(request.result); db.close(); };
          tx.onabort = tx.onerror = () => { resolve(undefined); db.close(); };
        } catch { resolve(undefined); db.close(); }
      };
    } catch { resolve(undefined); } // Storage blocked: the images stay in memory.
  });
}

export const saveArt = (slot: Slot, file: File) => run("readwrite", (s) => s.put(file, slot));
export const dropArt = (slot: Slot) => run("readwrite", (s) => s.delete(slot));
export const clearArt = () => run("readwrite", (s) => s.clear());
export async function loadArt(slot: Slot): Promise<File | null> {
  const saved: unknown = await run("readonly", (s) => s.get(slot));
  return saved instanceof File ? saved : null;
}
