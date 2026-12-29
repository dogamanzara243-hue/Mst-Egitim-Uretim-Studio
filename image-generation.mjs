const ENDPOINT = "https://image.pollinations.ai/prompt/";

export function getImageDimensions(aspectRatio = "16:9") {
  if (aspectRatio === "9:16") return { width: 432, height: 768 };
  if (aspectRatio === "1:1") return { width: 768, height: 768 };
  return { width: 768, height: 432 };
}

export function buildImageGenerationUrl(prompt, aspectRatio = "16:9", seed = Date.now()) {
  const cleanPrompt = String(prompt ?? "").trim();
  if (!cleanPrompt) throw new TypeError("Prompt boş olamaz.");
  const { width, height } = getImageDimensions(aspectRatio);
  const url = new URL(encodeURIComponent(cleanPrompt), ENDPOINT);
  url.searchParams.set("width", String(width));
  url.searchParams.set("height", String(height));
  url.searchParams.set("seed", String(seed));
  return url.href;
}

export async function fetchGeneratedImage(prompt, aspectRatio = "16:9") {
  const response = await fetch(buildImageGenerationUrl(prompt, aspectRatio), {
    method: "GET",
    mode: "cors",
    cache: "no-store"
  });

  if (!response.ok) {
    if (response.status === 402) {
      const retryAfter = response.headers.get("retry-after");
      throw new Error(retryAfter
        ? "Ücretsiz görsel sınırına ulaşıldı. " + retryAfter + " saniye sonra yeniden deneyin."
        : "Ücretsiz görsel sınırına ulaşıldı. Yaklaşık 45 saniye sonra yeniden deneyin.");
    }
    throw new Error("Görsel üretilemedi (HTTP " + response.status + "). Lütfen tekrar deneyin.");
  }

  const blob = await response.blob();
  if (!blob.type.startsWith("image/")) {
    throw new Error("Görsel servisi beklenen resim dosyasını döndürmedi.");
  }
  return blob;
}
