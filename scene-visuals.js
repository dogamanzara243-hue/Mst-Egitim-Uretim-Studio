import { buildVisualPrompt } from "./visual-prompt.mjs";
import { STYLE_PRESETS, buildStyledVisualPrompt } from "./style-engine.mjs";

const selectedImages = new Map();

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
}

function enhanceSceneCards() {
  document.querySelectorAll("[data-scene-card]").forEach(card => {
    const suggestion = card.querySelector(".scene-suggestion");
    if (!suggestion || suggestion.querySelector("[data-copy-visual-prompt]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary scene-prompt-copy";
    button.dataset.copyVisualPrompt = "";
    button.textContent = "Görsel promptunu kopyala";
    const status = document.createElement("p");
    status.className = "scene-prompt-status tiny muted";
    status.setAttribute("role", "status");
    status.hidden = true;
    suggestion.append(button, status);
  });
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
});

document.addEventListener("click", async event => {
  const copyButton = event.target.closest("[data-copy-visual-prompt]");
  if (copyButton) {
    const card = copyButton.closest("[data-scene-card]");
    const status = copyButton.parentElement.querySelector(".scene-prompt-status");
    try {
      const basePrompt = buildVisualPrompt({
        heading: card?.querySelector("[data-scene-heading]")?.value,
        narration: card?.querySelector("[data-scene-narration]")?.value,
        visualDirection: card?.querySelector("[data-scene-visual-direction]")?.textContent,
        aspectRatio: document.getElementById("ratio")?.value
      });
      const selectedStyle = document.getElementById("visualStyle")?.value || "realistic";
      const prompt = buildStyledVisualPrompt(basePrompt, selectedStyle);
      await copyText(prompt);
      status.textContent = "Seçilen tarzla görsel promptu panoya kopyalandı. Görsel aracınıza yapıştırabilirsiniz.";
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
  const preview = document.querySelector('[data-image-preview="' + sceneNumber + '"]');
  const input = document.querySelector('[data-scene-image="' + sceneNumber + '"]');
  if (preview) preview.innerHTML = "<span>Henüz görsel seçilmedi</span>";
  if (input) input.value = "";
  button.hidden = true;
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
  getFiles: () => new Map([...selectedImages].map(([number, item]) => [number, item.file]))
};
