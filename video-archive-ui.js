import { saveArchivedVideo, getArchivedVideos, deleteArchivedVideo, getVideoArchiveStorageEstimate } from "./video-archive.mjs";

const listNode = document.getElementById("videoArchiveList");
const statusNode = document.getElementById("videoArchiveStatus");
const storageNode = document.getElementById("videoArchiveStorage");
let currentUserId = "";
const activeUrls = new Set();

function setStatus(message, state = "info") {
  if (!statusNode) return;
  statusNode.textContent = message;
  statusNode.dataset.state = state;
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return (bytes / Math.pow(1024, index)).toFixed(index ? 1 : 0) + " " + units[index];
}

function releaseUrls() {
  for (const url of activeUrls) URL.revokeObjectURL(url);
  activeUrls.clear();
}

function renderVideos(records) {
  if (!listNode) return;
  releaseUrls();
  listNode.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "video-archive-empty";
    empty.textContent = "Henüz cihazınıza kaydedilmiş video bulunmuyor. Video oluşturduğunuzda burada listelenecek.";
    listNode.append(empty);
    return;
  }
  for (const record of records) {
    const card = document.createElement("article");
    card.className = "video-archive-card";
    const video = document.createElement("video");
    const url = URL.createObjectURL(record.blob);
    activeUrls.add(url);
    video.src = url;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.setAttribute("aria-label", record.title);
    const details = document.createElement("div");
    details.className = "video-archive-details";
    const title = document.createElement("h3");
    title.textContent = record.title;
    const meta = document.createElement("p");
    meta.className = "tiny muted";
    meta.textContent = new Date(record.createdAt).toLocaleString("tr-TR") + " · " +
      formatBytes(record.size) + " · " + (record.source === "presentation" ? "Sunum videosu" : "Eğitim videosu");
    const actions = document.createElement("div");
    actions.className = "video-archive-actions";
    const download = document.createElement("a");
    download.className = "secondary";
    download.href = url;
    download.download = "mst-" + record.id.split("::").pop() + ".webm";
    download.textContent = "Videoyu indir";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "secondary danger";
    remove.textContent = "Arşivden sil";
    remove.addEventListener("click", async () => {
      if (!window.confirm("Bu video yalnızca bu cihazdaki arşivden silinsin mi?")) return;
      remove.disabled = true;
      try {
        await deleteArchivedVideo(currentUserId, record.id.split("::").slice(1).join("::"));
        await refreshArchive();
        setStatus("Video cihaz arşivinden silindi.", "success");
      } catch (error) {
        setStatus(error.message || "Video silinemedi.", "error");
        remove.disabled = false;
      }
    });
    actions.append(download, remove);
    details.append(title, meta, actions);
    card.append(video, details);
    listNode.append(card);
  }
}

async function refreshArchive() {
  if (!currentUserId) return;
  const records = await getArchivedVideos(currentUserId);
  renderVideos(records);
  if (storageNode) {
    const estimate = await getVideoArchiveStorageEstimate().catch(() => null);
    storageNode.textContent = estimate
      ? "Bu tarayıcıda kullanılan alan: " + formatBytes(estimate.usage || 0) + " / " + formatBytes(estimate.quota || 0)
      : "Depolama kullanım bilgisi tarayıcı tarafından sunulmuyor.";
  }
}

async function saveVideo(event) {
  const { blob, title, source = "studio" } = event.detail || {};
  if (!currentUserId || !blob) return;
  setStatus("Video cihazınıza kaydediliyor…", "pending");
  try {
    const record = await saveArchivedVideo({
      userId: currentUserId,
      videoId: (globalThis.crypto?.randomUUID?.() || Date.now().toString()),
      title,
      blob,
      source
    });
    setStatus("“" + record.title + "” cihazınıza kaydedildi. Sunucuya yüklenmedi.", "success");
    await refreshArchive();
  } catch (error) {
    setStatus("Video oluşturuldu ancak cihaz arşivine kaydedilemedi: " +
      (error?.message || "Depolama alanını kontrol edin.") + " Videoyu indirerek saklayabilirsiniz.", "error");
  }
}

window.addEventListener("mst:auth-user", event => {
  currentUserId = String(event.detail?.userId || "");
  if (!currentUserId) {
    releaseUrls();
    listNode?.replaceChildren();
    setStatus("Video arşivini görüntülemek için giriş yapın.");
    return;
  }
  refreshArchive().catch(error => setStatus(error.message || "Video arşivi açılamadı.", "error"));
});

window.addEventListener("mst:video-ready", saveVideo);
window.addEventListener("mst:profile-opened", () => {
  refreshArchive().catch(error => setStatus(error.message || "Video arşivi yüklenemedi.", "error"));
});
