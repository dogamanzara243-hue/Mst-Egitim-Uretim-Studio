import { buildVisualPrompt } from "./visual-prompt.mjs";
import { STYLE_PRESETS, buildStyledVisualPrompt } from "./style-engine.mjs";
import { fetchGeneratedImage } from "./image-generation.mjs";
import { buildArchiveProjectId, saveArchivedSceneImage, getArchivedSceneImages, deleteArchivedSceneImage } from "./image-archive.mjs";

const selectedImages = new Map();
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
    await saveArchivedSceneImage(archiveProjectId, sceneNumber, file);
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
      previewImage(record.sceneNumber, file);
    }
    if (records.length) setArchiveStatus(records.length + " kayıtlı sahne görseli bu cihazdan yüklendi.", "success");
  } catch (error) {
    setArchiveStatus(error.message || "Kayıtlı görseller yüklenemedi.", "error");
  } finally {
    restoreInProgress = false;
  }
}

function previewImage(sceneNumber, file) {
  const preview = document.querySelector('[data-image-preview="' + sceneNumber + '"]');
  const remove = document.querySelector('[data-remove-image="' + sceneNumber + '"]');
  if (!preview || !remove) return;
  const previous = selectedImages.get(sceneNumber);
  if (previous) URL.revokeObjectURL(previous.url);
  const url = URL.createObjectURL(file);
  selectedImages.set(sceneNumber, { file, url });
  const image = document.createElement("img");
  image.src = url;
  image.alt = "Sahne " + sceneNumber + " görsel önizlemesi";
  preview.replaceChildren(image);
  remove.hidden = false;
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

  const button = event.target.closest("[data-remove-image]");
  if (!button) return;
  const sceneNumber = button.dataset.removeImage;
  const selected = selectedImages.get(sceneNumber);
  if (selected) URL.revokeObjectURL(selected.url);
  selectedImages.delete(sceneNumber);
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
    await restorePromise;
    return new Map([...selectedImages].map(([number, item]) => [number, item.file]));
  }
};
