import { DESIGN_TEMPLATES, getDesignTemplate, getCoverDimensions, buildCoverPrompt, buildDesignPrompt, getDesignPalette, getDesignOutput, normalizeDesignContent, wrapDesignText } from "./design-studio.mjs";

const byId = id => document.getElementById(id);
const canvas = byId("designCoverCanvas");
if (canvas) {
  const ctx = canvas.getContext("2d");
  const state = { templateId: "academic", image: null, ratio: "16:9", outputType: "cover", palette: getDesignPalette("academic") };

  function fitText(text, maxWidth, fontSize, weight = 800) {
    let size = fontSize;
    ctx.font = weight + " " + size + "px system-ui, sans-serif";
    while (ctx.measureText(text).width > maxWidth && size > 24) {
      size -= 2;
      ctx.font = weight + " " + size + "px system-ui, sans-serif";
    }
    return size;
  }

  function drawCover() {
    const template = getDesignTemplate(state.templateId);
    const output = getDesignOutput(state.outputType);
    const dimensions = state.outputType === "cover" ? getCoverDimensions(state.ratio) : { width: output.width, height: output.height };
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const w = canvas.width;
    const h = canvas.height;
    const [base, accent, textColor] = state.palette;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    if (state.image) {
      const imageRatio = state.image.width / state.image.height;
      const targetRatio = w / h;
      let sx = 0, sy = 0, sw = state.image.width, sh = state.image.height;
      if (imageRatio > targetRatio) {
        sw = state.image.height * targetRatio;
        sx = (state.image.width - sw) / 2;
      } else {
        sh = state.image.width / targetRatio;
        sy = (state.image.height - sh) / 2;
      }
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(state.image, sx, sy, sw, sh, 0, 0, w, h);
      ctx.restore();
    }

    const portrait = h > w;
    const isPoster = state.outputType === "poster" || state.outputType === "infographic";
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.96;
    if (portrait) {
      ctx.fillRect(0, h * (isPoster ? 0.86 : 0.68), w, h * (isPoster ? 0.14 : 0.32));
      ctx.fillRect(w * 0.09, h * 0.12, w * 0.018, h * 0.42);
    } else {
      ctx.fillRect(0, h * (isPoster ? 0.84 : 0.78), w, h * (isPoster ? 0.16 : 0.22));
      ctx.fillRect(w * 0.07, h * 0.17, w * 0.014, h * 0.48);
    }
    ctx.globalAlpha = 1;

    const title = byId("designCoverTitle").value.trim() || "EĞİTİM BAŞLIĞI";
    const subtitle = byId("designCoverSubtitle").value.trim();
    const institution = byId("designCoverInstitution").value.trim();
    const left = w * (portrait ? 0.14 : 0.11);
    const maxWidth = w * (portrait ? 0.76 : 0.79);
    const titleSize = fitText(title.toLocaleUpperCase("tr-TR"), maxWidth, portrait ? 64 : 76);
    ctx.fillStyle = textColor;
    ctx.font = "800 " + titleSize + "px system-ui, sans-serif";
    ctx.textBaseline = "middle";
    const words = title.toLocaleUpperCase("tr-TR").split(/\s+/);
    const lines = [];
    let line = "";
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    const lineHeight = titleSize * 1.18;
    const titleY = h * (isPoster ? 0.2 : portrait ? 0.31 : 0.37);
    lines.slice(0, isPoster ? 4 : portrait ? 5 : 3).forEach((part, index) => {
      ctx.fillText(part, left, titleY + index * lineHeight);
    });
    const subtitleY = titleY + Math.min(lines.length, isPoster ? 4 : portrait ? 5 : 3) * lineHeight + 22;
    if (subtitle) {
      ctx.font = "500 " + Math.max(24, titleSize * 0.38) + "px system-ui, sans-serif";
      ctx.fillText(subtitle.slice(0, 90), left, Math.min(subtitleY, h * 0.72));
    }
    if (isPoster) {
      const items = normalizeDesignContent(byId("designCoverContent").value);
      const itemSize = Math.max(22, Math.min(38, w * 0.026));
      const itemLineHeight = itemSize * 1.35;
      const itemGap = itemSize * 0.7;
      const contentTop = Math.max(subtitleY + (subtitle ? 64 : 20), h * 0.45);
      const contentBottom = h * 0.81;
      const availableHeight = Math.max(itemLineHeight, contentBottom - contentTop);
      const lineCapacity = Math.max(1, Math.floor(availableHeight / (itemLineHeight + itemGap)));
      const allLines = items.map(item => wrapDesignText(item, Math.max(12, Math.floor((maxWidth - 54) / (itemSize * 0.55)))));
      const totalLines = allLines.reduce((sum, lines) => sum + lines.length, 0);
      const scale = totalLines > lineCapacity ? Math.max(0.68, Math.sqrt(lineCapacity / totalLines)) : 1;
      const fontSize = Math.max(18, Math.floor(itemSize * scale));
      const lineHeight = fontSize * 1.35;
      const gap = fontSize * 0.7;
      ctx.font = "600 " + fontSize + "px system-ui, sans-serif";
      let y = contentTop + fontSize * 0.35;
      items.forEach((item, index) => {
        const lines = wrapDesignText(item, Math.max(12, Math.floor((maxWidth - 54) / (fontSize * 0.55))));
        if (y + lines.length * lineHeight > contentBottom) return;
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(left + 8, y, Math.max(5, fontSize * 0.12), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = textColor;
        lines.forEach((part, lineIndex) => ctx.fillText(part, left + 30, y + lineIndex * lineHeight, maxWidth - 30));
        y += lines.length * lineHeight + gap;
      });
    }
    if (institution) {
      ctx.font = "700 " + Math.max(20, w * 0.018) + "px system-ui, sans-serif";
      ctx.fillStyle = textColor;
      ctx.fillText(institution.slice(0, 70), left, h * (portrait ? 0.91 : 0.9));
    }
    byId("designCoverMeta").textContent = template.name + " · " + getDesignOutput(state.outputType).label + " · " + w + "×" + h;
  }

  function renderTemplateChoices() {
    byId("designTemplateChoices").innerHTML = DESIGN_TEMPLATES.map(template =>
      '<button type="button" class="design-template-choice' + (template.id === state.templateId ? ' selected' : '') + '" data-design-template="' + template.id + '">' +
      '<span class="design-template-swatch" style="--template-base:' + template.colors[0] + ';--template-accent:' + template.colors[1] + '"></span>' +
      '<b>' + template.name + '</b><small>' + template.description + '</small></button>'
    ).join("");
  }

  byId("designTemplateChoices").addEventListener("click", event => {
    const button = event.target.closest("[data-design-template]");
    if (!button) return;
    state.templateId = button.dataset.designTemplate;
    state.palette = getDesignPalette(state.templateId);
    ["designCoverBaseColor", "designCoverAccentColor", "designCoverTextColor"].forEach((id, index) => { byId(id).value = state.palette[index]; });
    renderTemplateChoices();
    drawCover();
  });

  ["designCoverTitle", "designCoverSubtitle", "designCoverInstitution"].forEach(id => {
    byId(id).addEventListener("input", drawCover);
  });
  ["designCoverBaseColor", "designCoverAccentColor", "designCoverTextColor"].forEach((id, index) => {
    byId(id).addEventListener("input", event => {
      state.palette[index] = event.target.value;
      drawCover();
    });
  });
  byId("designOutputType").addEventListener("change", event => {
    state.outputType = event.target.value;
    byId("designCoverRatio").disabled = state.outputType !== "cover";
    byId("designCoverContentWrap").hidden = state.outputType === "cover";
    drawCover();
  });
  byId("designCoverContent").addEventListener("input", drawCover);
  byId("designCoverRatio").addEventListener("change", event => {
    state.ratio = event.target.value;
    drawCover();
  });
  byId("designCoverImage").addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      byId("designCoverStatus").textContent = "Lütfen JPG, PNG veya WebP görsel seçin.";
      event.target.value = "";
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      state.image = image;
      URL.revokeObjectURL(url);
      drawCover();
      byId("designCoverStatus").textContent = "Görsel kapak önizlemesine eklendi.";
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      byId("designCoverStatus").textContent = "Görsel açılamadı. Başka bir dosya deneyin.";
    };
    image.src = url;
  });

  byId("designDownloadCover").addEventListener("click", () => {
    drawCover();
    canvas.toBlob(blob => {
      if (!blob) {
        byId("designCoverStatus").textContent = "Kapak dosyası oluşturulamadı.";
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "mst-egitim-" + state.outputType + ".png";
      link.click();
      URL.revokeObjectURL(url);
      byId("designCoverStatus").textContent = getDesignOutput(state.outputType).label + " PNG olarak indirildi.";
    }, "image/png");
  });

  byId("designGeneratePrompt").addEventListener("click", () => {
    byId("designAiPrompt").value = state.outputType === "cover"
      ? buildCoverPrompt({
          templateId: state.templateId,
          title: byId("designCoverTitle").value,
          subtitle: byId("designCoverSubtitle").value,
          institution: byId("designCoverInstitution").value
        })
      : buildDesignPrompt({
          outputType: state.outputType,
          templateId: state.templateId,
          title: byId("designCoverTitle").value,
          subtitle: byId("designCoverSubtitle").value,
          institution: byId("designCoverInstitution").value,
          content: byId("designCoverContent").value
        });
    byId("designAiPromptPanel").hidden = false;
    byId("designCoverStatus").textContent = "Yapay zekâ görsel araçlarında kullanabileceğiniz tasarım komutu hazırlandı.";
  });

  byId("designCopyPrompt").addEventListener("click", async () => {
    const prompt = byId("designAiPrompt").value;
    try {
      await navigator.clipboard.writeText(prompt);
      byId("designCoverStatus").textContent = "Tasarım komutu panoya kopyalandı.";
    } catch {
      byId("designAiPrompt").focus();
      byId("designAiPrompt").select();
      byId("designCoverStatus").textContent = "Metni seçtik. Kopyalamak için telefonunuzdaki Kopyala seçeneğini kullanın.";
    }
  });

  const courseTitle = byId("title");
  if (courseTitle) {
    byId("designCoverTitle").value = courseTitle.value;
    courseTitle.addEventListener("input", () => {
      if (!byId("designCoverTitle").dataset.edited) byId("designCoverTitle").value = courseTitle.value;
      drawCover();
    });
  }
  byId("designCoverTitle").addEventListener("input", () => {
    byId("designCoverTitle").dataset.edited = "true";
  });
  ["designCoverBaseColor", "designCoverAccentColor", "designCoverTextColor"].forEach((id, index) => { byId(id).value = state.palette[index]; });
  renderTemplateChoices();
  drawCover();
}
