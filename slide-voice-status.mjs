export function getSlideVoiceStatus(status, hasAudio = false, audioDurationSeconds = null) {
  if (status === "processing") {
    return { label: "Seslendiriliyor…", symbol: "◌", state: "processing" };
  }
  if (status === "error") {
    return { label: "Ses oluşturulamadı · Tekrar deneyin", symbol: "!", state: "error" };
  }
  if (status === "ready" || hasAudio) {
    return { label: "Ses hazır", symbol: "✓", state: "success", durationLabel: Number.isFinite(audioDurationSeconds) && audioDurationSeconds > 0 ? "Ses süresi: yaklaşık " + Math.ceil(audioDurationSeconds) + " sn" : "" };
  }
  return { label: "Henüz ses yok", symbol: "○", state: "idle" };
}
