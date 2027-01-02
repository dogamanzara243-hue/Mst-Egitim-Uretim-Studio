const DB_NAME = "mst-egitim-gorsel-arsivi";
const DB_VERSION = 1;
const STORE_NAME = "scene-images";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function buildArchiveProjectId(course, lessonCode) {
  const normalize = value => String(value ?? "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[ğüşıöç]/g, character => ({ ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c" })[character])
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/\./g, "-")
    .replace(/-+/g, "-");
  return (normalize(course) || "mst-egitim") + "__" + (normalize(lessonCode) || "genel");
}

export function validateSceneImage(file) {
  return Boolean(file && ALLOWED_TYPES.has(file.type) && file.size > 0 && file.size <= MAX_IMAGE_BYTES);
}

function openDatabase() {
  if (!("indexedDB" in globalThis)) {
    return Promise.reject(new Error("Bu tarayıcı kalıcı görsel arşivini desteklemiyor."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("projectId", "projectId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Görsel arşivi açılamadı."));
  });
}

async function withStore(mode, action) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    let result;
    try { result = action(store); }
    catch (error) { db.close(); reject(error); return; }
    transaction.oncomplete = () => { db.close(); resolve(result?.result); };
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error("Görsel arşivi işlemi başarısız.")); };
    transaction.onabort = () => { db.close(); reject(transaction.error || new Error("Görsel arşivi işlemi iptal edildi.")); };
  });
}

export async function saveArchivedSceneImage(projectId, sceneNumber, file, originalFile = file) {
  if (!projectId || !sceneNumber) throw new TypeError("Proje ve sahne bilgisi gerekli.");
  if (!validateSceneImage(file)) throw new TypeError("Yalnızca 10 MB altındaki JPG, PNG veya WebP görseller kaydedilebilir.");
  const id = projectId + "::" + String(sceneNumber);
  await withStore("readwrite", store => store.put({
    id, projectId, sceneNumber: String(sceneNumber),
    name: file.name || "sahne-gorseli",
    type: file.type, blob: file,
    originalName: originalFile?.name || file.name || "sahne-gorseli",
    originalType: originalFile?.type || file.type,
    originalBlob: originalFile || file,
    updatedAt: Date.now()
  }));
}

export async function getArchivedSceneImages(projectId) {
  if (!projectId) return [];
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).index("projectId").getAll(projectId);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error("Kayıtlı görseller okunamadı."));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error("Arşiv okunamadı.")); };
  });
}

export async function deleteArchivedSceneImage(projectId, sceneNumber) {
  if (!projectId || !sceneNumber) return;
  await withStore("readwrite", store => store.delete(projectId + "::" + String(sceneNumber)));
}
