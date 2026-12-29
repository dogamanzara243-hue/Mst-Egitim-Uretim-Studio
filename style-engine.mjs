export const STYLE_PRESETS = Object.freeze([
  {
    id: "realistic",
    label: "Fotoğraf gerçekçi",
    prompt: "FOTOĞRAF GERÇEKÇİLİĞİ: Gerçek dünyaya uygun ışık, doğal malzeme dokuları, gerçekçi oranlar ve profesyonel belgesel fotoğraf estetiği kullan. Sahne güvenlik veya kurtarma konusundaysa tehlikeli uygulamayı özendirici biçimde göstermeden, nötr ve açıklayıcı kal."
  },
  {
    id: "3d",
    label: "3D animasyon",
    prompt: "3D TARZ: Yüksek kaliteli üç boyutlu eğitim animasyonu estetiği, temiz geometriler, dengeli materyaller, yumuşak stüdyo aydınlatması ve anlaşılır hacimsel kompozisyon kullan."
  },
  {
    id: "anime",
    label: "Anime",
    prompt: "ANİME TARZI: Özgün anime illüstrasyonu, temiz konturlar, kontrollü cel-shading, etkileyici fakat kurumsal eğitime uygun renkler ve okunaklı kompozisyon kullan. Mevcut bir anime yapımının karakterlerini veya ayırt edici tasarımını kopyalama."
  },
  {
    id: "2d",
    label: "2D vektör",
    prompt: "2D VEKTÖR TARZI: Düz renk alanları, sade geometrik şekiller, tutarlı çizgi kalınlığı, net ikonlar ve kurumsal infografik düzeni kullan."
  },
  {
    id: "sketch",
    label: "Karakalem / çizim",
    prompt: "KARAKALEM TARZI: Temiz kurşun kalem çizgileri, kontrollü tarama, beyaz veya açık kâğıt dokusu ve öğretici teknik eskiz estetiği kullan. Yazılar ve önemli ayrıntılar kolay okunmalı."
  },
  {
    id: "pixel-art",
    label: "Pixel Art",
    prompt: "PIXEL ART TARZI: Tutarlı piksel ızgarası, sınırlı renk paleti, net silüetler ve yüksek okunabilirlik kullan. Küçük ayrıntılar yerine temel kavramları belirginleştir."
  }
]);

export function getStylePreset(styleId) {
  const preset = STYLE_PRESETS.find(style => style.id === styleId);
  if (!preset) throw new RangeError("Bilinmeyen görsel tarzı: " + String(styleId));
  return preset;
}

export function buildStyledVisualPrompt(basePrompt, styleId) {
  const prompt = String(basePrompt ?? "").trim();
  if (!prompt) throw new TypeError("Görsel promptu boş olamaz.");
  const preset = getStylePreset(styleId);
  return prompt + "\n\nGÖRSEL TARZ: " + preset.prompt;
}
