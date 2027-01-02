export const DESIGN_TEMPLATES = [
  {
    id: "military",
    name: "Askerî eğitim",
    category: "Kurumsal",
    description: "Lacivert ve çelik tonları; düzenli, ciddi ve kurumsal eğitim kapakları.",
    colors: ["#10243d", "#1f4d73", "#d8e7f5"],
    promptStyle: "askerî eğitim ve kurumsal bilgilendirme"
  },
  {
    id: "rescue",
    name: "Afet ve arama kurtarma",
    category: "Uygulamalı eğitim",
    description: "Turuncu vurgu, koyu zemin ve güvenlik odaklı infografik dili.",
    colors: ["#172b3b", "#e87524", "#f7f1e7"],
    promptStyle: "afet ve arama kurtarma"
  },
  {
    id: "academic",
    name: "Akademik eğitim",
    category: "Akademik",
    description: "Açık zemin, mavi vurgu ve okunaklı ders başlıkları.",
    colors: ["#f3f6fb", "#245b91", "#172235"],
    promptStyle: "akademik ders ve bilimsel eğitim"
  },
  {
    id: "infographic",
    name: "Modern infografik",
    category: "Anlatım",
    description: "Canlı vurgu renkleri, geometrik alanlar ve modern açıklayıcı anlatım.",
    colors: ["#17243a", "#6d5ce7", "#f3f6ff"],
    promptStyle: "modern infografik ve açıklayıcı eğitim videosu"
  }
];

export function getDesignTemplate(id) {
  return DESIGN_TEMPLATES.find(item => item.id === id) || DESIGN_TEMPLATES.find(item => item.id === "academic");
}

export function getCoverDimensions(ratio) {
  if (ratio === "9:16") return { width: 720, height: 1280 };
  if (ratio === "1:1") return { width: 1080, height: 1080 };
  return { width: 1280, height: 720 };
}

export function buildCoverPrompt({ templateId, title, subtitle = "", institution = "" } = {}) {
  const template = getDesignTemplate(templateId);
  const safeTitle = String(title || "Eğitim başlığı").trim();
  const details = [String(subtitle || "").trim(), String(institution || "").trim()].filter(Boolean);
  return [
    "Türkçe bir eğitim videosu kapağı tasarla.",
    "Tasarım tarzı: " + template.promptStyle + ".",
    "Ana başlık: " + safeTitle + ".",
    details.length ? "Ek metin: " + details.join(" · ") + "." : "",
    "Yüksek okunabilirlik, güçlü hiyerarşi, dengeli boşluk, profesyonel kompozisyon.",
    "Yazım hatası, uydurma logo, sahte kurum arması veya gerçek dışı teknik bilgi kullanma.",
    "Başlık metnini görselin içinde doğru ve eksiksiz yaz."
  ].filter(Boolean).join(" ");
}


export function normalizeDesignColor(value, fallback) {
  const color = String(value || "").trim();
  return /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(color) ? color : fallback;
}

export function getDesignPalette(templateId, overrides = []) {
  const defaults = getDesignTemplate(templateId).colors;
  return defaults.map((fallback, index) => normalizeDesignColor(overrides[index], fallback));
}


const DESIGN_OUTPUTS = {
  cover: { id: "cover", label: "Eğitim kapağı", width: 1280, height: 720 },
  poster: { id: "poster", label: "Eğitim posteri", width: 1240, height: 1754 },
  infographic: { id: "infographic", label: "Dikey infografik", width: 1080, height: 1920 }
};

export function getDesignOutput(id) {
  return DESIGN_OUTPUTS[id] || DESIGN_OUTPUTS.cover;
}

export function normalizeDesignContent(value) {
  return String(value || "")
    .split(/\r?\n/)
    .map(line => line.trim().slice(0, 180))
    .filter(Boolean)
    .slice(0, 8);
}


export function wrapDesignText(value, maxChars = 28) {
  const limit = Math.max(1, Math.floor(Number(maxChars) || 28));
  const words = String(value || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (word.length > limit) {
      if (line) lines.push(line), line = "";
      for (let i = 0; i < word.length; i += limit) lines.push(word.slice(i, i + limit));
      continue;
    }
    const next = line ? line + " " + word : word;
    if (next.length > limit && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function buildDesignPrompt({ outputType = "cover", templateId, title, subtitle = "", institution = "", content = "" } = {}) {
  const template = getDesignTemplate(templateId);
  const output = getDesignOutput(outputType);
  const safeTitle = String(title || "Eğitim başlığı").trim();
  const items = normalizeDesignContent(content);
  const format = outputType === "poster"
    ? "A4 eğitim posteri, dikey sayfa düzeni"
    : outputType === "infographic"
      ? "dikey eğitim infografiği, adım adım görsel anlatım"
      : "eğitim videosu kapağı";
  return [
    "Türkçe " + format + " tasarla.",
    "Tasarım tarzı: " + template.promptStyle + ".",
    "Ana başlık: " + safeTitle + ".",
    String(subtitle || "").trim() ? "Alt başlık: " + String(subtitle).trim() + "." : "",
    String(institution || "").trim() ? "Kurum: " + String(institution).trim() + "." : "",
    items.length ? "İçerik maddeleri: " + items.join("; ") + "." : "",
    "Okunaklı Türkçe tipografi, net başlık hiyerarşisi, dengeli boşluk ve yüksek kontrast kullan.",
    "Metinleri taşırma, üst üste bindirme veya kırpma; her maddeyi ayrı ve okunabilir yerleştir.",
    "Yazım hatası, uydurma logo, sahte kurum arması veya gerçek dışı teknik bilgi kullanma."
  ].filter(Boolean).join(" ");
}
