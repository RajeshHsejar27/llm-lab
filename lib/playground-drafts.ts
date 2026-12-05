type DraftContent = {
  sessionName: string;
  prompt: string;
  panels: { messages: { role: string; content: string }[] }[];
};

type DraftSummary = { key: string; name: string };

function summarize(key: string, draft: DraftContent): DraftSummary {
  const firstPrompt = draft.prompt || draft.panels.flatMap(p => p.messages).find(m => m.role === "user")?.content;
  const title = draft.sessionName && draft.sessionName !== "Untitled Session" ? draft.sessionName : firstPrompt;
  return { key, name: title?.slice(0, 80) || "Untitled draft" };
}

let connection: Promise<IDBDatabase> | undefined;

function open() {
  return connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("llmlab-playground", 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("drafts")) db.createObjectStore("drafts");
      const summaries = db.createObjectStore("summaries", { keyPath: "key" });
      const cursor = req.transaction!.objectStore("drafts").openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        summaries.put(summarize(String(row.key), row.value));
        row.continue();
      };
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
    req.onerror = () => { connection = undefined; reject(req.error); };
  });
}

export async function readDraft<T>(key: string): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = db.transaction("drafts").objectStore("drafts").get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function writeDraft(key: string, value: DraftContent) {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["drafts", "summaries"], "readwrite");
    tx.objectStore("drafts").put(value, key);
    tx.objectStore("summaries").put(summarize(key, value));
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export async function listDrafts(prefix: string): Promise<DraftSummary[]> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = db.transaction("summaries").objectStore("summaries").getAll(IDBKeyRange.bound(prefix, prefix + "\uffff"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
