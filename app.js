"use strict";
const el = id => document.getElementById(id);
let currentPackage = null;

const SPEECH_RATE_WPM = 135;
const PAUSE_SECONDS_PER_PARAGRAPH = 1.5;
const DURATION_TOLERANCE_RATIO = 0.10;

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function estimateSpeechSeconds(text) {
  const words = countWords(text);
  if (!words) return 0;
  return Math.ceil((words / SPEECH_RATE_WPM) * 60 + PAUSE_SECONDS_PER_PARAGRAPH);
}

function formatDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} saniye`;
  if (seconds === 0) return `${minutes} dakika`;
  return `${minutes} dakika ${seconds} saniye`;
}

function assessDuration(estimatedSeconds, targetSeconds) {
  const difference = targetSeconds - estimatedSeconds;
  const tolerance = targetSeconds * DURATION_TOLERANCE_RATIO;
  if (Math.abs(difference) <= tolerance) {
    return {
      status: "close_to_target",
      note: "Tahmini anlatım süresi hedef süreyle uyumlu."
    };
  }
  if (difference > 0) {
    return {
      status: "shorter_than_target",
      note: `Metin hedef süreden yaklaşık ${formatDuration(difference)} daha kısa. Hedef süreye ulaşmak için anlatım içeriğini geliştirin; sessizlik ekleyerek süreyi uzatmayın.`
    };
  }
  return {
    status: "longer_than_target",
    note: `Metin hedef süreyi yaklaşık ${formatDuration(Math.abs(difference))} aşıyor. Anlatımı kısaltın veya daha uzun bir hedef süre seçin.`
  };
}

function buildPackage() {
  const narration = el("script").value.trim();
  if (!narration) {
    el("message").textContent = "Önce anlatım metnini girin.";
    return;
  }

  const paragraphs = narration.split(/\n+/).map(x => x.trim()).filter(Boolean);
  const targetSeconds = Number.parseInt(el("duration").value, 10) * 60;
  const scenes = paragraphs.map((paragraph, index) => ({
    scene_number: index + 1,
    heading: index === 0 ? "Konuya giriş" : `Temel açıklama ${index + 1}`,
    narration: paragraph,
    visual_direction: "Metindeki kavramı açıklayan sade, etiketli eğitim görseli. Gerçek uygulama talimatı veya teknik yük değeri üretme.",
    word_count: countWords(paragraph),
    estimated_seconds: estimateSpeechSeconds(paragraph)
  }));
  const estimatedTotalSeconds = scenes.reduce((sum, scene) => sum + scene.estimated_seconds, 0);
  const durationAssessment = assessDuration(estimatedTotalSeconds, targetSeconds);

  currentPackage = {
    schema_version: "0.1.2",
    project: "MST Eğitim Üretim Stüdyosu",
    course: el("course").value.trim(),
    micro_lesson_code: el("code").value.trim(),
    video_title: el("title").value.trim(),
    target_duration: el("duration").value,
    target_duration_seconds: targetSeconds,
    estimated_total_seconds: estimatedTotalSeconds,
    duration_difference_seconds: targetSeconds - estimatedTotalSeconds,
    duration_assessment: durationAssessment.status,
    duration_note: durationAssessment.note,
    narration: {
      voice: el("voice").value,
      language: "tr-TR",
      estimated_speech_rate_wpm: SPEECH_RATE_WPM
    },
    video: {
      aspect_ratio: el("ratio").value,
      resolution_target: el("resolution").value
    },
    production_mode: "automatic",
    infrastructure: "hybrid",
    scenes,
    outputs: ["video.mp4", "audio.mp3", "subtitles.srt", "lesson-notes.pdf", "manifest.json"],
    production_status: "scenario_package_ready",
    limitations: [
      "Konuşma süresi, dakikada 135 kelimelik tahmini anlatım hızına ve paragraf başına kısa geçiş payına göre hesaplanır.",
      "Tahmini süre gerçek seslendirme üretildikten sonra ölçülerek güncellenmelidir.",
      "Bu sürüm gerçek MP3 üretmez.",
      "Bu sürüm gerçek görsel üretmez.",
      "Bu sürüm gerçek SRT veya MP4 oluşturmaz.",
      "Hedef süre ile tahmini anlatım süresi arasındaki fark kullanıcıya bildirilir; metin zorla hedef süreye yayılmaz."
    ]
  };

  el("download").disabled = false;
  el("message").textContent = `Senaryo paketi hazır: ${scenes.length} sahne. Tahmini anlatım: ${formatDuration(estimatedTotalSeconds)}. Hedef: ${formatDuration(targetSeconds)}. ${durationAssessment.note}`;
  el("progress").style.width = "16%";
  document.querySelectorAll(".step em").forEach((node, index) => {
    node.textContent = index === 0 ? "Paket hazır" : "Bekliyor";
  });
  el("preview").innerHTML = `<div><small>SAHNE 1 / ${scenes.length}</small><strong>${escapeHtml(scenes[0].heading)}</strong><small>${escapeHtml(scenes[0].narration.slice(0, 150))}…</small></div>`;
}

function downloadJson() {
  if (!currentPackage) return;
  const blob = new Blob([JSON.stringify(currentPackage, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `ders-${currentPackage.micro_lesson_code.replace(/\./g, "-")}-senaryo.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

el("prepare").addEventListener("click", buildPackage);
el("download").addEventListener("click", downloadJson);
