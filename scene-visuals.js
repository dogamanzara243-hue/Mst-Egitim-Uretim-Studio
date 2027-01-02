import { buildVisualPrompt } from "./visual-prompt.mjs";
import { rotateImageFile, cropImageFile, calculateCenteredCrop } from "./image-editing.mjs";
import { STYLE_PRESETS, buildStyledVisualPrompt } from "./style-engine.mjs";
import { fetchGeneratedImage } from "./image-generation.mjs";
import { buildArchiveProjectId, saveArchivedSceneImage, getArchivedSceneImages, deleteArchivedSceneImage } from "./image-archive.mjs";

const selectedImages = new Map();
const originalImages = new Map();
let archiveProjectId = "";
let restoreInProgress = false;
let restorePromise = Promise.resolve();

function currentArchiveProjectId() {
  return buildArchiveProjectId(document.getElementById("course")?.value, document.getElementById("code")?.value);
}

function setArchiveStatus(message, state = "info") {
  const node = document.getElementById("imageArchiveStatus");
  if (!node) return;
  node.textContent = message;
  node.dataset.state = state;
}

async function persistImage(sceneNumber, file) {
  try {
    await saveArchivedSceneImage(archiveProjectId, sceneNumber, file, originalImages.get(sceneNumber) || file);
    setArchiveStatus("Görseller bu cihazda otomatik kaydediliyor.", "success");
  } catch (error) {
    setArchiveStatus(error.message || "Görsel cihaza kaydedilemedi.", "error");
  }
}

async function restoreArchivedImages() {
  if (restoreInProgress || !archiveProjectId) return;
  const cards = [...document.querySelectorAll("[data-scene-card]")];
  if (!cards.length) return;
  restoreInProgress = true;
  try {
    const records = await getArchivedSceneImages(archiveProjectId);
    for (const record of records) {
      const card = cards.find(item => item.dataset.sceneCard === record.sceneNumber);
      if (!card || selectedImages.has(record.sceneNumber)) continue;
      const file = new File([record.blob], record.name || "sahne-gorseli", { type: record.type || record.blob.type });
      if (record.originalBlob) originalImages.set(record.sceneNumber, new File([record.originalBlob], record.originalName || record.name || "orijinal-gorsel", { type: record.originalType || record.type || record.originalBlob.type }));
      else originalImages.set(record.sceneNumber, file);
      previewImage(record.sceneNumber, file, true);
    }
    if (records.length) setArchiveStatus(records.length + " kayıtlı sahne görseli bu cihazdan yüklendi.", "success");
  } catch (error) {
    setArchiveStatus(error.message || "Kayıtlı görseller yüklenemedi.", "error");
  } finally {
    restoreInProgress = false;
  }
}

function previewImage(sceneNumber, file, preserveOriginal = false) {
  const preview = document.querySelector('[data-image-preview="' + sceneNumber + '"]');
  const remove = document.querySelector('[data-remove-image="' + sceneNumber + '"]');
  if (!preview || !remove) return;
  if (!preserveOriginal || !originalImages.has(sceneNumber)) originalImages.set(sceneNumber, file);
  const previous = selectedImages.get(sceneNumber);
  if (previous) URL.revokeObjectURL(previous.url);
  const url = URL.createObjectURL(file);
  selectedImages.set(sceneNumber, { file, url });
  const image = document.createElement("img");
  image.src = url;
  image.alt = "Sahne " + sceneNumber + " görsel önizlemesi";
  preview.replaceChildren(image);
  remove.hidden = false;
  let tools = preview.parentElement.querySelector("[data-image-edit-tools]");
  if (!tools) {
    tools = document.createElement("div");
    tools.className = "scene-image-edit-tools";
    tools.dataset.imageEditTools = "";
    tools.innerHTML = '<button type="button" class="secondary" data-rotate-image="-90">↶ Sola döndür</button><button type="button" class="secondary" data-rotate-image="90">↷ Sağa döndür</button><button type="button" class="secondary" data-crop-image>Kırp</button><button type="button" class="secondary" data-reset-image>Orijinale dön</button>';
    preview.after(tools);
  }
  tools.hidden = false;
}

function enhanceStyleSelector() {
  const toolbar = document.querySelector(".scene-toolbar");
  if (!toolbar || toolbar.querySelector("[data-visual-style]")) return;

  const wrapper = document.createElement("div");
  wrapper.className = "visual-style-control";
  const label = document.createElement("label");
  label.htmlFor = "visualStyle";
  label.textContent = "Görsel tarzı";
  const select = document.createElement("select");
  select.id = "visualStyle";
  select.dataset.visualStyle = "";
  STYLE_PRESETS.forEach(style => {
    const option = document.createElement("option");
    option.value = style.id;
    option.textContent = style.label;
    select.append(option);
  });
  wrapper.append(label, select);
  toolbar.append(wrapper);

  if (!toolbar.querySelector("#imageArchiveStatus")) {
    const status = document.createElement("p");
    status.id = "imageArchiveStatus";
    status.className = "image-archive-status tiny muted";
    status.dataset.state = "info";
    status.setAttribute("role", "status");
    status.textContent = "Sahne görselleri bu cihazda saklanır.";
    toolbar.append(status);
  }
}

function enhanceSceneCards() {
  document.querySelectorAll("[data-scene-card]").forEach(card => {
    const suggestion = card.querySelector(".scene-suggestion");
    if (!suggestion) return;

    if (!suggestion.querySelector("[data-copy-visual-prompt]")) {
      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "secondary scene-prompt-copy";
      copyButton.dataset.copyVisualPrompt = "";
      copyButton.textContent = "Görsel promptunu kopyala";
      suggestion.append(copyButton);
    }

    if (!suggestion.querySelector("[data-generate-scene-image]")) {
      const generateButton = document.createElement("button");
      generateButton.type = "button";
      generateButton.className = "primary scene-image-generate";
      generateButton.dataset.generateSceneImage = "";
      generateButton.textContent = "✦ Bu sahne için görsel üret";
      suggestion.append(generateButton);
    }

    if (!suggestion.querySelector(".scene-prompt-status")) {
      const status = document.createElement("p");
      status.className = "scene-prompt-status tiny muted";
      status.setAttribute("role", "status");
      status.hidden = true;
      suggestion.append(status);
    }
  });
}

function getStyledPrompt(card) {
  const basePrompt = buildVisualPrompt({
    heading: card?.querySelector("[data-scene-heading]")?.value,
    narration: card?.querySelector("[data-scene-narration]")?.value,
    visualDirection: card?.querySelector("[data-scene-visual-direction]")?.textContent,
    aspectRatio: document.getElementById("ratio")?.value
  });
  const selectedStyle = document.getElementById("visualStyle")?.value || "realistic";
  return buildStyledVisualPrompt(basePrompt, selectedStyle);
}

let cropSceneNumber = "";
let cropDialogReady = false;

function ensureCropDialog() {
  if (cropDialogReady) return document.getElementById("sceneImageCropDialog");
  const dialog = document.createElement("dialog");
  dialog.id = "sceneImageCropDialog";
  dialog.className = "scene-image-crop-dialog";
  dialog.innerHTML = `
    <div class="scene-image-crop-head"><div><b>Görseli kırp</b><p>Oranı ve yakınlaştırmayı ayarlayıp sonucu kaydedin.</p></div><button type="button" class="secondary" data-crop-close aria-label="Kapat">✕</button></div>
    <div class="scene-image-crop-preview"><img data-crop-preview alt="Kırpma önizlemesi"></div>
    <label for="sceneCropRatio">Kırpma oranı</label>
    <select id="sceneCropRatio"><option value="16/9">16:9 — Yatay video</option><option value="9/16">9:16 — Dikey video</option><option value="1/1">1:1 — Kare</option><option value="4/3">4:3</option><option value="3/2">3:2</option><option value="original">Orijinal oran</option></select>
    <label for="sceneCropZoom">Yakınlaştırma <output data-crop-zoom-label>1.0×</output></label>
    <input id="sceneCropZoom" type="range" min="1" max="3" step="0.1" value="1">
    <div class="scene-image-crop-actions"><button type="button" class="secondary" data-crop-close>Vazgeç</button><button type="button" class="primary" data-crop-apply>Kırp ve kaydet</button></div>
    <p class="tiny muted" data-crop-status role="status"></p>`;
  document.body.append(dialog);
  cropDialogReady = true;
  dialog.addEventListener("click", event => {
    if (event.target.closest("[data-crop-close]")) dialog.close();
    if (!event.target.closest("[data-crop-apply]")) return;
    const selected = selectedImages.get(cropSceneNumber);
    const image = dialog.querySelector("[data-crop-preview]");
    if (!selected || !image?.naturalWidth) return;
    const ratioValue = dialog.querySelector("#sceneCropRatio").value;
    const ratio = ratioValue === "original" ? image.naturalWidth / image.naturalHeight : ratioValue.split("/").reduce((a, b) => Number(a) / Number(b));
    const zoom = Number(dialog.querySelector("#sceneCropZoom").value) || 1;
    const crop = calculateCenteredCrop(image.naturalWidth, image.naturalHeight, ratio, zoom);
    const apply = dialog.querySelector("[data-crop-apply]");
    const status = dialog.querySelector("[data-crop-status]");
    apply.disabled = true;
    status.textContent = "Görsel kırpılıyor…";
    cropImageFile(selected.file, crop).then(async file => {
      previewImage(cropSceneNumber, file, true);
      await persistImage(cropSceneNumber, file);
      dialog.close();
    }).catch(error => {
      status.textContent = error.message || "Görsel kırpılamadı.";
    }).finally(() => { apply.disabled = false; });
  });
  dialog.querySelector("#sceneCropZoom").addEventListener("input", event => {
    dialog.querySelector("[data-crop-zoom-label]").textContent = Number(event.target.value).toFixed(1) + "×";
    updateCropPreview(dialog);
  });
  dialog.querySelector("#sceneCropRatio").addEventListener("change", () => updateCropPreview(dialog));
  return dialog;
}

function updateCropPreview(dialog) {
  const image = dialog.querySelector("[data-crop-preview]");
  if (!image?.naturalWidth) return;
  const value = dialog.querySelector("#sceneCropRatio").value;
  const ratio = value === "original" ? image.naturalWidth / image.naturalHeight : value.split("/").reduce((a, b) => Number(a) / Number(b));
  image.parentElement.style.aspectRatio = String(ratio);
  image.style.transform = "scale(" + (Number(dialog.querySelector("#sceneCropZoom").value) || 1) + ")";
}

function openCropEditor(sceneNumber) {
  const selected = selectedImages.get(sceneNumber);
  if (!selected) return;
  cropSceneNumber = sceneNumber;
  const dialog = ensureCropDialog();
  const image = dialog.querySelector("[data-crop-preview]");
  image.src = selected.url;
  dialog.querySelector("#sceneCropRatio").value = "16/9";
  dialog.querySelector("#sceneCropZoom").value = "1";
  dialog.querySelector("[data-crop-zoom-label]").textContent = "1.0×";
  dialog.querySelector("[data-crop-status]").textContent = "";
  image.onload = () => updateCropPreview(dialog);
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

async function copyText(text) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("Tarayıcı panoya kopyalamaya izin vermedi.");
}

document.addEventListener("change", event => {
  const input = event.target.closest("[data-scene-image]");
  if (!input || !input.files || !input.files[0]) return;
  const file = input.files[0];
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    input.value = "";
    window.alert("Lütfen JPG, PNG veya WebP biçiminde bir görsel seçin.");
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    input.value = "";
    window.alert("Görsel en fazla 10 MB olabilir. Daha küçük bir görsel seçin.");
    return;
  }
  previewImage(input.dataset.sceneImage, file);
  persistImage(input.dataset.sceneImage, file);
});

document.addEventListener("click", async event => {
  const generateButton = event.target.closest("[data-generate-scene-image]");
  if (generateButton) {
    const card = generateButton.closest("[data-scene-card]");
    const sceneNumber = card?.getAttribute("data-scene-card");
    const status = generateButton.parentElement.querySelector(".scene-prompt-status");
    if (!card || !sceneNumber || !status) return;

    generateButton.disabled = true;
    generateButton.textContent = "Görsel hazırlanıyor…";
    status.hidden = false;
    status.dataset.state = "info";
    status.textContent = "Sahne metni seçilen tarzla görsel servisine gönderiliyor. Bu işlem biraz sürebilir.";

    try {
      const prompt = getStyledPrompt(card);
      const aspectRatio = document.getElementById("ratio")?.value || "16:9";
      const blob = await fetchGeneratedImage(prompt, aspectRatio);
      const mime = blob.type.split(";")[0] || "image/jpeg";
      const extension = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
      const file = new File([blob], "sahne-" + sceneNumber + "-ai." + extension, { type: mime });
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("Üretilen görsel 10 MB sınırını aşıyor; bu sahneye eklenmedi.");
      }
      previewImage(sceneNumber, file);
      await persistImage(sceneNumber, file);
      status.textContent = "Görsel üretildi, sahneye eklendi ve cihaz arşivine kaydedildi. Ücretsiz servisin filigranı bulunabilir.";
      status.dataset.state = "success";
    } catch (error) {
      status.textContent = error.message || "Görsel üretilemedi. Biraz sonra yeniden deneyin.";
      status.dataset.state = "error";
    } finally {
      generateButton.disabled = false;
      generateButton.textContent = "✦ Yeniden görsel üret";
    }
    return;
  }

  const copyButton = event.target.closest("[data-copy-visual-prompt]");
  if (copyButton) {
    const card = copyButton.closest("[data-scene-card]");
    const status = copyButton.parentElement.querySelector(".scene-prompt-status");
    try {
      await copyText(getStyledPrompt(card));
      status.textContent = "Seçilen tarzla görsel promptu panoya kopyalandı.";
      status.dataset.state = "success";
    } catch (error) {
      status.textContent = error.message || "Prompt kopyalanamadı.";
      status.dataset.state = "error";
    }
    status.hidden = false;
    return;
  }

  const rotateButton = event.target.closest("[data-rotate-image]");
  if (rotateButton) {
    const tools = rotateButton.closest("[data-image-edit-tools]");
    const sceneNumber = tools?.parentElement.querySelector("[data-remove-image]")?.dataset.removeImage;
    const selected = selectedImages.get(sceneNumber);
    if (!selected) return;
    rotateButton.disabled = true;
    try {
      const file = await rotateImageFile(selected.file, Number(rotateButton.dataset.rotateImage));
      previewImage(sceneNumber, file, true);
      await persistImage(sceneNumber, file);
    } catch (error) {
      setArchiveStatus(error.message || "Görsel döndürülemedi.", "error");
    } finally { rotateButton.disabled = false; }
    return;
  }

  const resetButton = event.target.closest("[data-reset-image]");
  if (resetButton) {
    const sceneNumber = resetButton.closest("[data-image-edit-tools]")?.parentElement.querySelector("[data-remove-image]")?.dataset.removeImage;
    const original = originalImages.get(sceneNumber);
    if (!original) return;
    previewImage(sceneNumber, original, true);
    await persistImage(sceneNumber, original);
    setArchiveStatus("Orijinal görsel geri yüklendi.", "success");
    return;
  }

  const cropButton = event.target.closest("[data-crop-image]");
  if (cropButton) {
    const sceneNumber = cropButton.closest("[data-image-edit-tools]")?.parentElement.querySelector("[data-remove-image]")?.dataset.removeImage;
    openCropEditor(sceneNumber);
    return;
  }

  const button = event.target.closest("[data-remove-image]");
  if (!button) return;
  const sceneNumber = button.dataset.removeImage;
  const selected = selectedImages.get(sceneNumber);
  if (selected) URL.revokeObjectURL(selected.url);
  selectedImages.delete(sceneNumber);
  originalImages.delete(sceneNumber);
  const editTools = button.parentElement.querySelector("[data-image-edit-tools]");
  if (editTools) editTools.hidden = true;
  deleteArchivedSceneImage(archiveProjectId, sceneNumber).then(() => setArchiveStatus("Sahne " + sceneNumber + " görseli arşivden kaldırıldı.", "success")).catch(error => setArchiveStatus(error.message || "Arşiv kaydı kaldırılamadı.", "error"));
  const preview = document.querySelector('[data-image-preview="' + sceneNumber + '"]');
  const input = document.querySelector('[data-scene-image="' + sceneNumber + '"]');
  if (preview) preview.innerHTML = "<span>Henüz görsel seçilmedi</span>";
  if (input) input.value = "";
  button.hidden = true;
});

document.addEventListener("mst:scenes-ready", async () => {
  archiveProjectId = currentArchiveProjectId();

  for (const item of selectedImages.values()) {
    URL.revokeObjectURL(item.url);
  }
  selectedImages.clear();

  setArchiveStatus("Bu dersin kayıtlı sahne görselleri aranıyor.", "info");
  restorePromise = restoreArchivedImages();
});

enhanceStyleSelector();
const sceneObserver = new MutationObserver(() => {
  enhanceStyleSelector();
  enhanceSceneCards();
});
sceneObserver.observe(document.getElementById("preview"), { childList: true, subtree: true });
enhanceSceneCards();

// Read-only bridge for the local video renderer. Files remain in this browser tab.
window.MSTSceneVisuals = {
  getFiles: async () => {
    // The video renderer may be opened after scene cards are rebuilt or if the
    // scenes-ready event fired before this module finished initializing.
    // Resolve the project lazily and make one final archive-restore attempt
    // before exposing the image map to the renderer.
    if (!archiveProjectId) archiveProjectId = currentArchiveProjectId();
    if (!restoreInProgress) restorePromise = restoreArchivedImages();
    await restorePromise;
    return new Map([...selectedImages].map(([number, item]) => [number, item.file]));
  }
};
