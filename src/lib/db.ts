import type { ExamAttempt } from "../types/cbt";

const DB_NAME = "cbt_skd_cpns_db";
const DB_VERSION = 1;
const STORE_ATTEMPTS = "attempts";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ATTEMPTS)) {
        const store = db.createObjectStore(STORE_ATTEMPTS, { keyPath: "id" });
        store.createIndex("by_package", "packageSlug", { unique: false });
        store.createIndex("by_updatedAt", "updatedAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Gagal membuka IndexedDB"));
  });

  return dbPromise;
}

export async function listAttempts(): Promise<ExamAttempt[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ATTEMPTS, "readonly");
    const store = tx.objectStore(STORE_ATTEMPTS);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as ExamAttempt[]).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error("Gagal membaca riwayat"));
  });
}

export async function getAttempt(id: string): Promise<ExamAttempt | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ATTEMPTS, "readonly");
    const store = tx.objectStore(STORE_ATTEMPTS);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result as ExamAttempt | undefined);
    req.onerror = () => reject(req.error ?? new Error("Gagal membaca sesi"));
  });
}

export async function saveAttempt(attempt: ExamAttempt): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ATTEMPTS, "readwrite");
    const store = tx.objectStore(STORE_ATTEMPTS);
    const req = store.put(attempt);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error("Gagal menyimpan sesi"));
  });
}

export async function deleteAttempt(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ATTEMPTS, "readwrite");
    const store = tx.objectStore(STORE_ATTEMPTS);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error("Gagal menghapus riwayat"));
  });
}

export function createNewAttempt(
  packageSlug: string,
  packageTitle: string,
  durationMinutes: number,
): ExamAttempt {
  const now = new Date().toISOString();
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  return {
    id,
    packageSlug,
    packageTitle,
    status: "in_progress",
    startedAt: now,
    updatedAt: now,
    durationSeconds: durationMinutes * 60,
    elapsedSeconds: 0,
    currentQuestion: 1,
    answers: {},
    flagged: [],
    questionTimes: {},
  };
}

/**
 * Waktu ujian tetap berjalan saat tab/aplikasi ditutup: selisih antara
 * penyimpanan terakhir (updatedAt) dan sekarang ditambahkan ke elapsedSeconds.
 */
export function withBackgroundElapsed(attempt: ExamAttempt, now = Date.now()): ExamAttempt {
  if (attempt.status !== "in_progress") return attempt;
  const lastSeen = Date.parse(attempt.updatedAt);
  if (Number.isNaN(lastSeen)) return attempt;
  const gapSec = Math.floor((now - lastSeen) / 1000);
  if (gapSec <= 0) return attempt;
  return {
    ...attempt,
    elapsedSeconds: Math.min(attempt.durationSeconds, attempt.elapsedSeconds + gapSec),
    updatedAt: new Date(now).toISOString(),
  };
}
