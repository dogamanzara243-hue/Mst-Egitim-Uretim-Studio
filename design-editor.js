import { getEditorFormat, createDesignElement, clampElementPosition, createHistory, pushHistory, undoHistory, redoHistory, hitTestDesignElement } from "./design-editor.mjs";

const $ = id => document.getElementById(id);
const canvas = $("workshopCanvas");
if (canvas) {
  const ctx = canvas.getContext("2d");
  const state = { format: "poster", background: "#f3f6fb", elements: [], selectedId: null, dragging: null, history: null };
  const selected = () => state.elements.find(item => item.id === state.selectedId) || null;
  const snapshot = () => ({ format: state.format, background: state.background, selectedId: state.selectedId, elements: state.elements.map(({ image, ...item }) => ({ ...item })) });
  function updateHistoryButtons() {
    $("workshopUndo").disabled = !state.history?.past.length;
    $("workshopRedo").disabled = !state.history?.future.length;
  }
  function saveHistory() {
    const next = snapshot();
    if (JSON.stringify(next) !== JSON.stringify(state.history.present)) state.history = pushHistory(state.history, next);
    updateHistoryButtons();
  }
  function restoreHistory(next) {
    state.format = next.format; state.background = next.background; state.selectedId = next.selectedId;
    state.elements = next.elements.map(item => {
      if (item.type !== "image" || !item.src) return { ...item };
      const image = new Image(); image.onload = draw; image.src = item.src;
      return { ...item, image };
    });
    const format = getEditorFormat(state.format);
    canvas.width = format.width; canvas.height = format.height;
    $("workshopFormat").value = state.format; $("workshopBackground").value = state.background;
    draw(); updateHistoryButtons();
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = state.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const item of state.elements) {
      ctx.save();
      ctx.translate(item.x + item.width / 2, item.y + item.height / 2);
      ctx.rotate((Number(item.rotation) || 0) * Math.PI / 180);
      ctx.translate(-item.width / 2, -item.height / 2);
      if (item.type === "rect" || item.type === "circle") {
        ctx.fillStyle = item.color;
        if (item.type === "circle") {
          ctx.beginPath(); ctx.ellipse(item.width / 2, item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2); ctx.fill();
        } else ctx.fillRect(0, 0, item.width, item.height);
      } else if (item.type === "image" && item.image) ctx.drawImage(item.image, 0, 0, item.width, item.height);
      else if (item.type === "text") {
        ctx.fillStyle = item.color; ctx.font = (item.fontWeight || "700") + " " + item.fontSize + "px system-ui, sans-serif"; ctx.textBaseline = "top"; ctx.textAlign = item.textAlign || "left";
        String(item.text || "").split("\n").forEach((line, index) => ctx.fillText(line, item.textAlign === "center" ? item.width / 2 : item.textAlign === "right" ? item.width : 0, index * item.fontSize * 1.2, item.width));
      }
      if (item.id === state.selectedId) {
        ctx.strokeStyle = "#e87524"; ctx.lineWidth = Math.max(3, canvas.width / 300);
        ctx.setLineDash([12, 8]); ctx.strokeRect(0, 0, item.width, item.height);
        ctx.setLineDash([]); ctx.fillStyle = "#fff"; ctx.fillRect(item.width - 10, item.height - 10, 20, 20);
        ctx.strokeRect(item.width - 10, item.height - 10, 20, 20);
      }
      ctx.restore();
    }
    renderLayers(); syncProperties();
  }

  function renderLayers() {
    $("workshopLayers").innerHTML = state.elements.length ? [...state.elements].reverse().map((item, index) =>
      '<button type="button" class="workshop-layer' + (item.id === state.selectedId ? ' active' : '') + '" data-workshop-layer="' + item.id + '">' +
      (state.elements.length - index) + ". " + (item.type === "text" ? (item.text || "Metin").slice(0, 28) : item.type === "image" ? "Görsel" : item.type === "rect" ? "Dikdörtgen" : "Daire") + "</button>"
    ).join("") : '<p class="tiny muted">Henüz öğe eklenmedi.</p>';
  }

  function syncProperties() {
    const item = selected();
    ["workshopText", "workshopColor", "workshopFontSize", "workshopTextAlign", "workshopFontWeight", "workshopRotation", "workshopWidth", "workshopHeight", "workshopDelete"].forEach(id => { $(id).disabled = !item; });
    $("workshopText").disabled = !item || item.type !== "text";
    $("workshopFontSize").disabled = !item || item.type !== "text";\n    $("workshopTextAlign").disabled = !item || item.type !== "text";\n    $("workshopFontWeight").disabled = !item || item.type !== "text";
    if (!item) return;
    $("workshopText").value = document.activeElement === $("workshopText") ? $("workshopText").value : (item.text || "");
    $("workshopColor").value = item.color || "#245b91";
    $("workshopFontSize").value = item.fontSize || 48;
    $("workshopFontSizeValue").textContent = item.fontSize || 48;\n    $("workshopTextAlign").value = item.textAlign || "left";\n    $("workshopFontWeight").value = item.fontWeight || "700";
    $("workshopRotation").value = Math.max(-180, Math.min(180, Number(item.rotation) || 0));
    $("workshopRotationValue").textContent = (Number(item.rotation) || 0) + "°";
    $("workshopWidth").value = item.width; $("workshopWidth").max = canvas.width;
    $("workshopHeight").value = item.height; $("workshopHeight").max = canvas.height;
  }

  function add(type) {
    const item = createDesignElement(type, state.elements.length);
    item.id = "element-" + Date.now() + "-" + state.elements.length;
    if (type === "text") item.text = "Metninizi buraya yazın";
    state.elements.push(item); state.selectedId = item.id; draw(); saveHistory();
    $("workshopStatus").textContent = "Yeni öğe eklendi. Tuval üzerinde taşıyabilirsiniz.";
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  }
  function hitTest(p) {
    return hitTestDesignElement(state.elements, p);
  }
  canvas.addEventListener("pointerdown", event => {
    const p = point(event), item = hitTest(p);
    state.selectedId = item?.id || null;
    const resize = item && p.x >= item.x + item.width - 24 && p.y >= item.y + item.height - 24;
    state.dragging = item ? { id: item.id, mode: resize ? "resize" : "move", dx: p.x - item.x, dy: p.y - item.y, startX: p.x, startY: p.y, width: item.width, height: item.height } : null;
    if (item) canvas.setPointerCapture(event.pointerId);
    draw();
  });
  canvas.addEventListener("pointermove", event => {
    if (!state.dragging) return;
    const item = selected(); if (!item) return;
    const p = point(event);
    if (state.dragging.mode === "resize") {
      item.width = Math.max(20, Math.min(canvas.width - item.x, state.dragging.width + p.x - state.dragging.startX));
      item.height = Math.max(20, Math.min(canvas.height - item.y, state.dragging.height + p.y - state.dragging.startY));
    } else {
      Object.assign(item, clampElementPosition({ ...item, x: p.x - state.dragging.dx, y: p.y - state.dragging.dy }, canvas.width, canvas.height));
    }
    draw();
  });
  canvas.addEventListener("pointerup", () => { if (state.dragging) saveHistory(); state.dragging = null; });
  canvas.addEventListener("pointercancel", () => { if (state.dragging) saveHistory(); state.dragging = null; });

  $("workshopLayers").addEventListener("click", event => {
    const button = event.target.closest("[data-workshop-layer]");
    if (button) { state.selectedId = button.dataset.workshopLayer; draw(); }
  });
  $("workshopUndo").addEventListener("click", () => {
    state.history = undoHistory(state.history); restoreHistory(state.history.present);
    $("workshopStatus").textContent = "Son işlem geri alındı.";
  });
  $("workshopRedo").addEventListener("click", () => {
    state.history = redoHistory(state.history); restoreHistory(state.history.present);
    $("workshopStatus").textContent = "İşlem yeniden uygulandı.";
  });
  $("workshopAddText").addEventListener("click", () => add("text"));
  $("workshopAddRect").addEventListener("click", () => add("rect"));
  $("workshopAddCircle").addEventListener("click", () => add("circle"));
  $("workshopText").addEventListener("input", event => { const item = selected(); if (item) { item.text = event.target.value; draw(); } });
  $("workshopColor").addEventListener("input", event => { const item = selected(); if (item) { item.color = event.target.value; draw(); } });
  $("workshopFontSize").addEventListener("input", event => { const item = selected(); if (item) { item.fontSize = Number(event.target.value); draw(); } });
  $("workshopFontSize").addEventListener("change", saveHistory);\n  $("workshopTextAlign").addEventListener("change", event => { const item = selected(); if (item) { item.textAlign = event.target.value; draw(); saveHistory(); } });\n  $("workshopFontWeight").addEventListener("change", event => { const item = selected(); if (item) { item.fontWeight = event.target.value; draw(); saveHistory(); } });
  $("workshopRotation").addEventListener("input", event => { const item = selected(); if (item) { item.rotation = Number(event.target.value); $("workshopRotationValue").textContent = item.rotation + "°"; draw(); } });
  $("workshopRotation").addEventListener("change", saveHistory);
  $("workshopWidth").addEventListener("input", event => { const item = selected(); if (item) { item.width = Number(event.target.value); draw(); } });
  $("workshopWidth").addEventListener("change", saveHistory);
  $("workshopHeight").addEventListener("input", event => { const item = selected(); if (item) { item.height = Number(event.target.value); draw(); } });
  $("workshopHeight").addEventListener("change", saveHistory);
  $("workshopDelete").addEventListener("click", () => {
    state.elements = state.elements.filter(item => item.id !== state.selectedId); state.selectedId = null; draw(); saveHistory();
    $("workshopStatus").textContent = "Seçili öğe silindi.";
  });
  $("workshopBackground").addEventListener("input", event => { state.background = event.target.value; draw(); });
  $("workshopBackground").addEventListener("change", saveHistory);
  $("workshopFormat").addEventListener("change", event => {
    state.format = event.target.value;
    const format = getEditorFormat(state.format);
    canvas.width = format.width; canvas.height = format.height;
    state.elements = state.elements.map(item => clampElementPosition(item, canvas.width, canvas.height));
    draw(); saveHistory(); $("workshopStatus").textContent = format.label + " tuval boyutu seçildi.";
  });
  $("workshopImage").addEventListener("change", event => {
    const file = event.target.files?.[0]; if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      $("workshopStatus").textContent = "JPG, PNG veya WebP görsel seçin."; event.target.value = ""; return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const item = createDesignElement("image", state.elements.length);
        item.id = "element-" + Date.now(); item.image = image; item.src = String(reader.result);
        item.width = Math.min(480, image.width); item.height = Math.min(360, image.height);
        item.x = Math.max(0, (canvas.width - item.width) / 2); item.y = Math.max(0, (canvas.height - item.height) / 2);
        state.elements.push(item); state.selectedId = item.id; draw();
        $("workshopStatus").textContent = "Görsel eklendi. Tuval üzerinde taşıyabilirsiniz.";
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file); event.target.value = "";
  });
  $("workshopExport").addEventListener("click", () => {
    const current = state.selectedId; state.selectedId = null; draw();
    canvas.toBlob(blob => {
      if (!blob) {
        $("workshopStatus").textContent = "PNG dosyası oluşturulamadı."; state.selectedId = current; draw(); return;
      }
      const url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url; link.download = "mst-tasarim-atolyesi-" + state.format + ".png"; link.click(); URL.revokeObjectURL(url);
      $("workshopStatus").textContent = "Tasarım PNG olarak indirildi."; state.selectedId = current; draw();
    }, "image/png");
  });
  state.history = createHistory(snapshot());
  updateHistoryButtons();
  draw();
}
