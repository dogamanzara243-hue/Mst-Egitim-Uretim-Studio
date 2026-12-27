"use strict";
const el = id => document.getElementById(id);
let currentPackage = null;

const APP_VERSION = "0.1.4";
const SPEECH_RATE_WPM = 135;
const PAUSE_SECONDS_PER_PARAGRAPH = 1.5;
const DURATION_TOLERANCE_RATIO = 0.10;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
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

function formatSrtTime(totalSeconds) {
  const milliseconds = Math.max(0, Math.round(totalSeconds * 1000));
  const hours = Math.floor(milliseconds / 3600000);
  const minutes = Math.floor((milliseconds % 3600000) / 60000);
  const seconds = Math.floor((milliseconds % 60000) / 1000);
  const millis = milliseconds % 1000;
  return [hours, minutes, seconds].map(v => String(v).padStart(2, "0")).join(":") + "," + String(millis).padStart(3, "0");
}

function wrapSubtitle(text, maxLength = 42) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  words.forEach(word => {
    if (line && (line + " " + word).length > maxLength) {
      lines.push(line);
      line = word;
    } else {
      line = line ? line + " " + word : word;
    }
  });
  if (line) lines.push(line);
  return lines.join("\n");
}

function assessDuration(estimatedSeconds, targetSeconds) {
  const difference = targetSeconds - estimatedSeconds;
  const tolerance = targetSeconds * DURATION_TOLERANCE_RATIO;
  if (Math.abs(difference) <= tolerance) {
    return { status: "close_to_target", note: "Tahmini anlatım süresi hedef süreyle uyumlu." };
  }
  if (difference > 0) {
    return { status: "shorter_than_target", note: `Metin hedef süreden yaklaşık ${formatDuration(difference)} daha kısa. Hedef süreye ulaşmak için anlatım içeriğini geliştirin; sessizlik ekleyerek süreyi uzatmayın.` };
  }
  return { status: "longer_than_target", note: `Metin hedef süreyi yaklaşık ${formatDuration(Math.abs(difference))} aşıyor. Anlatımı kısaltın veya daha uzun bir hedef süre seçin.` };
}

function makeScenes(paragraphs) {
  let cursor = 0;
  return paragraphs.map((paragraph, index) => {
    const duration = estimateSpeechSeconds(paragraph);
    const scene = {
      scene_number: index + 1,
      heading: index === 0 ? "Konuya giriş" : `Temel açıklama ${index + 1}`,
      narration: paragraph,
      visual_direction: "Kavramı sade ve etiketli bir eğitim infografiğiyle açıkla. Gerçek kurtarma uygulaması, ankraj seçimi, yük değeri veya operasyonel talimat gösterme.",
      word_count: countWords(paragraph),
      estimated_seconds: duration,
      start_seconds: cursor,
      end_seconds: cursor + duration
    };
    cursor += duration;
    return scene;
  });
}

function buildPackage() {
  const narration = el("script").value.trim();
  if (!narration) {
    el("message").textContent = "Önce anlatım metnini girin.";
    return;
  }

  const paragraphs = narration.split(/\n+/).map(x => x.trim()).filter(Boolean);
  const targetSeconds = Number.parseInt(el("duration").value, 10) * 60;
  const scenes = makeScenes(paragraphs);
  const estimatedTotalSeconds = scenes.reduce((sum, scene) => sum + scene.estimated_seconds, 0);
  const durationAssessment = assessDuration(estimatedTotalSeconds, targetSeconds);

  currentPackage = {
    schema_version: APP_VERSION,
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
    video: { aspect_ratio: el("ratio").value, resolution_target: el("resolution").value },
    production_mode: "automatic",
    infrastructure: "hybrid",
    scenes,
    outputs: ["manifest.json", "subtitles-estimated.srt", "scene-visual-brief.txt"],
    production_status: "preproduction_package_ready",
    limitations: [
      "Sahne zamanları 135 kelime/dakika tahmini anlatım hızına göre hesaplanır; gerçek ses kaydıyla yeniden senkronize edilmelidir.",
      "Oluşturulan SRT tahmini zaman kodları içerir; gerçek ses altyazısı değildir.",
      "Bu sürüm gerçek MP3 veya ses dosyası üretmez.",
      "Bu sürüm yapay zekâ görseli üretmez; sahne başına görsel üretim brief'i hazırlar.",
      "Bu sürüm tarayıcı desteğine göre WebM video montajı yapar; MP4 çıktısı sağlamaz.",
      "Hedef süre ile tahmini anlatım süresi arasındaki fark kullanıcıya bildirilir; metin sessizlik eklenerek zorla uzatılmaz."
    ]
  };

  el("download").disabled = false;
  el("downloadSrt").disabled = false;
  el("downloadVisualBrief").disabled = false;
  el("message").textContent = `Ön hazırlık paketi hazır: ${scenes.length} sahne. Tahmini anlatım: ${formatDuration(estimatedTotalSeconds)}. Hedef: ${formatDuration(targetSeconds)}. ${durationAssessment.note} Altyazı zamanları tahminidir.`;
  renderScenes(scenes);
  // The legacy single-page progress elements are not part of the modular wizard.
  // Keep scene generation independent from removed legacy DOM nodes.
  window.dispatchEvent(new CustomEvent("mst:scenes-ready", { detail: { count: scenes.length } }));
}

function renderScenes(scenes) {
  el("preview").innerHTML = scenes.map(scene =>
    '<article class="scene-card" data-scene-card="' + scene.scene_number + '">' +
    '<div class="scene-meta">SAHNE ' + scene.scene_number + ' · ' + formatDuration(scene.start_seconds) + ' – ' + formatDuration(scene.end_seconds) + '</div>' +
    '<strong>' + escapeHtml(scene.heading) + '</strong>' +
    '<p>' + escapeHtml(scene.narration) + '</p>' +
    '<small>' + scene.word_count + ' kelime · yaklaşık ' + scene.estimated_seconds + ' sn</small>' +
    '<div class="scene-visual"><label for="sceneImage-' + scene.scene_number + '">Bu sahneye görsel ekle</label>' +
    '<input id="sceneImage-' + scene.scene_number + '" type="file" accept="image/jpeg,image/png,image/webp" data-scene-image="' + scene.scene_number + '">' +
    '<div class="scene-image-preview" data-image-preview="' + scene.scene_number + '"><span>Henüz görsel seçilmedi</span></div>' +
    '<button class="secondary scene-remove-image" type="button" data-remove-image="' + scene.scene_number + '" hidden>Görseli kaldır</button></div></article>'
  ).join("");
}

function downloadBlob(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function safeFilename(value) {
  return value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "ders";
}

function downloadJson() {
  if (!currentPackage) return;
  downloadBlob(`ders-${currentPackage.micro_lesson_code.replace(/\./g, "-")}-senaryo.json`, JSON.stringify(currentPackage, null, 2), "application/json;charset=utf-8");
}

function downloadSrt() {
  if (!currentPackage) return;
  const content = currentPackage.scenes.map((scene, index) =>
    `${index + 1}\n${formatSrtTime(scene.start_seconds)} --> ${formatSrtTime(scene.end_seconds)}\n${wrapSubtitle(scene.narration)}`
  ).join("\n\n") + "\n";
  downloadBlob(`ders-${safeFilename(currentPackage.micro_lesson_code)}-tahmini-altyazi.srt`, content, "text/plain;charset=utf-8");
}

function downloadVisualBrief() {
  if (!currentPackage) return;
  const content = [
    `EĞİTİM: ${currentPackage.course}`,
    `DERS: ${currentPackage.video_title}`,
    `ORAN: ${currentPackage.video.aspect_ratio} | ÇÖZÜNÜRLÜK: ${currentPackage.video.resolution_target}`,
    "",
    ...currentPackage.scenes.flatMap(scene => [
      `SAHNE ${scene.scene_number}: ${scene.heading}`,
      `ANLATIM: ${scene.narration}`,
      `GÖRSEL BRIEF: ${scene.visual_direction}`,
      "STİL: Kurumsal eğitim infografiği, sade kompozisyon, yüksek okunabilirlik, Türkçe etiketler.",
      "GÜVENLİK: Gerçek ankraj uygulaması, bağlantı adımları, teknik yük değerleri veya operasyonel kurtarma talimatları uydurma.",
      ""
    ])
  ].join("\n");
  downloadBlob(`ders-${safeFilename(currentPackage.micro_lesson_code)}-gorsel-briefi.txt`, content, "text/plain;charset=utf-8");
}

el("prepare").addEventListener("click", buildPackage);
el("download").addEventListener("click", downloadJson);
el("downloadSrt").addEventListener("click", downloadSrt);
el("downloadVisualBrief").addEventListener("click", downloadVisualBrief);
