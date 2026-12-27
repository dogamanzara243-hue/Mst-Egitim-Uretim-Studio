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

document.addEventListener("click", event => {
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


// Read-only bridge for the local video renderer. Files remain in this browser tab.
window.MSTSceneVisuals = {
  getFiles: () => new Map([...selectedImages].map(([number, item]) => [number, item.file]))
};
