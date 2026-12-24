"use strict";
const el = id => document.getElementById(id);
let currentPackage = null;

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function allocateSceneDurations(paragraphs, totalSeconds) {
  const weights = paragraphs.map(text => Math.max(1, text.split(/\s+/).filter(Boolean).length));
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  const exact = weights.map(weight => (weight / totalWeight) * totalSeconds);
  const seconds = exact.map(value => Math.floor(value));
  let remaining = totalSeconds - seconds.reduce((sum, value) => sum + value, 0);
  const order = exact.map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction);
  for (let i = 0; i < remaining; i++) seconds[order[i % order.length].index]++;
  return seconds;
}

function buildPackage() {
  const narration = el("script").value.trim();
  if (!narration) {
    el("message").textContent = "Önce anlatım metnini girin.";
    return;
  }

  const paragraphs = narration.split(/\n+/).map(x => x.trim()).filter(Boolean);
  const targetSeconds = Number.parseInt(el("duration").value, 10) * 60;
  const durations = allocateSceneDurations(paragraphs, targetSeconds);
  const scenes = paragraphs.map((paragraph, index) => ({
    scene_number: index + 1,
    heading: index === 0 ? "Konuya giriş" : `Temel açıklama ${index + 1}`,
    narration: paragraph,
    visual_direction: "Metindeki kavramı açıklayan sade, etiketli eğitim görseli. Gerçek uygulama talimatı veya teknik yük değeri üretme.",
    estimated_seconds: durations[index]
  }));

  currentPackage = {
    schema_version: "0.1.1",
    project: "MST Eğitim Üretim Stüdyosu",
    course: el("course").value.trim(),
    micro_lesson_code: el("code").value.trim(),
    video_title: el("title").value.trim(),
    target_duration: el("duration").value,
    estimated_total_seconds: targetSeconds,
    video: {
      aspect_ratio: el("ratio").value,
      resolution_target: el("resolution").value
    },
    narration: {
      voice: el("voice").value,
      language: "tr-TR"
    },
    production_mode: "automatic",
    infrastructure: "hybrid",
    scenes,
    outputs: ["video.mp4", "audio.mp3", "subtitles.srt", "lesson-notes.pdf", "manifest.json"],
    production_status: "scenario_package_ready",
    limitations: [
      "Bu sürüm gerçek MP3 üretmez.",
      "Bu sürüm gerçek görsel üretmez.",
      "Bu sürüm gerçek SRT veya MP4 oluşturmaz.",
      "Sahne süreleri hedef toplam süreye göre planlanmıştır; nihai süre seslendirme ve montaj sırasında doğrulanmalıdır."
    ]
  };

  el("download").disabled = false;
  el("message").textContent = `Senaryo paketi hazır: ${scenes.length} sahne, toplam hedef ${targetSeconds} saniye. Henüz medya üretilmedi.`;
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
