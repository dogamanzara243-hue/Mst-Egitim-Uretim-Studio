const DB_NAME = "mst-egitim-video-arsivi";
const DB_VERSION = 1;
const STORE_NAME = "videos";

export function buildVideoArchiveId(userId, videoId) {
  const owner = String(userId || "").trim();
  const id = String(videoId || "").trim();
  if (!owner || !id) throw new TypeError("Kullanıcı ve video kimliği gerekli.");
  return owner + "::" + id;
}

export function validateVideoBlob(blob) {
  return Boolean(blob && typeof blob.size === "number" && blob.size > 0 &&
    typeof blob.type === "string" && blob.type.startsWith("video/"));
}

export function createVideoArchiveRecord({ userId, videoId, title, blob, source = "studio", createdAt = Date.now() }) {
  if (!String(userId || "").trim()) throw new TypeError("Kullanıcı oturumu bulunamadı.");
  if (!validateVideoBlob(blob)) throw new TypeError("Geçerli bir video dosyası bulunamadı.");
  const safeTitle = String(title || "İsimsiz video").trim().slice(0, 160) || "İsimsiz video";
  return {
    id: buildVideoArchiveId(userId, videoId || createdAt),
    userId: String(userId),
    title: safeTitle,
    blob,
    type: blob.type || "video/webm",
    size: blob.size,
    source: source === "presentation" ? "presentation" : "studio",
    createdAt: Number(createdAt) || Date.now()
  };
}

function openDatabase() {
  if (!("indexedDB" in globalThis)) {
    return Promise.reject(new Error("Bu tarayıcı cihaz içi video arşivini desteklemiyor."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("userId", "userId", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Video arşivi açılamadı."));
  });
}

export async function saveArchivedVideo(options) {
  const record = createVideoArchiveRecord(options);
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(record);
    transaction.oncomplete = () => { db.close(); resolve(record); };
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error("Video cihazınıza kaydedilemedi. Depolama alanını kontrol edin.")); };
    transaction.onabort = () => { db.close(); reject(transaction.error || new Error("Video kaydı iptal edildi.")); };
  });
}

export async function getArchivedVideos(userId) {
  if (!userId) return [];
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).index("userId").getAll(String(userId));
    request.onsuccess = () => resolve((request.result || []).sort((a, b) => b.createdAt - a.createdAt));
    request.onerror = () => reject(request.error || new Error("Kayıtlı videolar okunamadı."));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error("Video arşivi okunamadı.")); };
  });
}

export async function deleteArchivedVideo(userId, videoId) {
  if (!userId || !videoId) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(buildVideoArchiveId(userId, videoId));
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error("Video silinemedi.")); };
  });
}

export async function getVideoArchiveStorageEstimate() {
  if (!navigator.storage?.estimate) return null;
  return navigator.storage.estimate();
}
