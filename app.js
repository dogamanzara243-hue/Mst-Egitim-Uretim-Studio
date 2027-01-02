"use strict";
const el = id => document.getElementById(id);
let currentPackage = null;

const APP_VERSION = "0.2.0";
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

function splitLongParagraph(paragraph, maxWords = 72) {
  const sentences = paragraph.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [paragraph];
  const chunks = [];
  let current = "";
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (current && countWords(current + " " + sentence) > maxWords) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = current ? current + " " + sentence : sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function classifyScene(text, index, total) {
  const value = text.toLocaleLowerCase("tr-TR");
  if (index === 0) return "Giriş";
  if (index === total - 1) return "Özet";
  if (/örneğin|örnek olarak|uygulamada|senaryo/.test(value)) return "Örnek";
  if (/dikkat|uyarı|tehlike|risk|yanlış|sakıncalı/.test(value)) return "Uyarı";
  if (/nedir|tanım|ifade eder|anlamına gelir|kavram/.test(value)) return "Tanım";
  if (/sonuç olarak|özetle|bu nedenle|dolayısıyla/.test(value)) return "Sonuç";
  return "Açıklama";
}

function makeHeading(paragraph, index, type) {
  const clean = paragraph.replace(/^[\s•\-–—]+/, "").trim();
  const firstSentence = (clean.match(/^.{1,100}?(?:[.!?]|$)/u) || [clean])[0];
  let heading = firstSentence
    .replace(/^(?:bu bölümde|bu derste|öncelikle|şimdi)\s+/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
  if (heading.length > 58) heading = heading.slice(0, 55).replace(/\s+\S*$/, "") + "…";
  if (heading.length < 8) heading = type + " · Sahne " + (index + 1);
  return heading.charAt(0).toLocaleUpperCase("tr-TR") + heading.slice(1);
}

function makeVisualDirection(type, paragraph) {
  const base = {
    "Giriş": "Dersin ana kavramını tanıtan sade bir açılış infografiği; tek ana başlık ve anlaşılır bir sembol.",
    "Tanım": "Kavramı kısa etiketler ve basit bir şema ile açıklayan eğitim infografiği.",
    "Örnek": "Metindeki örneği temsil eden, gerçek uygulama talimatı içermeyen basit senaryo çizimi.",
    "Uyarı": "Dikkat edilmesi gereken noktaları belirgin ama sakin bir uyarı kartı ve sembollerle göster.",
    "Özet": "Ana öğrenme noktalarını 3 kısa madde halinde toparlayan kapanış infografiği.",
    "Sonuç": "Sonuç ve çıkarımı öne çıkaran sade özet kartı.",
    "Açıklama": "Metindeki ana ilişkiyi adım adım değil, kavramsal bir şema ve kısa etiketlerle açıkla."
  }[type] || "Sade ve okunaklı bir eğitim infografiği hazırla.";
  return base + " İçerikte olmayan teknik değer, işlem adımı veya güvenlik iddiası ekleme.";
}

function makeScenes(paragraphs) {
  const units = paragraphs.flatMap(paragraph => splitLongParagraph(paragraph));
  let cursor = 0;
  return units.map((paragraph, index) => {
    const type = classifyScene(paragraph, index, units.length);
    const duration = estimateSpeechSeconds(paragraph);
    const scene = {
      scene_number: index + 1,
      scene_type: type,
      heading: makeHeading(paragraph, index, type),
      narration: paragraph,
      visual_direction: makeVisualDirection(type, paragraph),
      word_count: countWords(paragraph),
      estimated_seconds: duration,
      start_seconds: cursor,
      end_seconds: cursor + duration
    };
    cursor += duration;
    return scene;
  });
}

function refreshPackageFromEditor() {
  if (!currentPackage) return;
  let cursor = 0;
  currentPackage.scenes = [...document.querySelectorAll("[data-scene-card]")].map((card, index) => {
    const narration = card.querySelector("[data-scene-narration]")?.value.trim() || "";
    const heading = card.querySelector("[data-scene-heading]")?.value.trim() || "Sahne " + (index + 1);
    const type = card.querySelector("[data-scene-type]")?.value || "Açıklama";
    const voiceId = card.querySelector("[data-scene-voice]")?.value || "kadin_1";
    const duration = estimateSpeechSeconds(narration);
    const scene = {
      scene_number: index + 1, scene_type: type, heading, narration, voiceId,
      visual_direction: makeVisualDirection(type, narration),
      word_count: countWords(narration), estimated_seconds: duration,
      start_seconds: cursor, end_seconds: cursor + duration
    };
    cursor += duration;
    card.dataset.sceneCard = String(index + 1);
    const meta = card.querySelector(".scene-meta");
    if (meta) meta.textContent = "SAHNE " + (index + 1) + " · " + formatDuration(scene.start_seconds) + " – " + formatDuration(scene.end_seconds);
    const stats = card.querySelector("[data-scene-stats]");
    if (stats) stats.textContent = scene.word_count + " kelime · yaklaşık " + duration + " sn";
    const visual = card.querySelector("[data-scene-visual-direction]");
    if (visual) visual.textContent = scene.visual_direction;
    return scene;
  });
  currentPackage.estimated_total_seconds = cursor;
  currentPackage.duration_difference_seconds = currentPackage.target_duration_seconds - cursor;
  currentPackage.duration_assessment = assessDuration(cursor, currentPackage.target_duration_seconds).status;
  currentPackage.duration_note = assessDuration(cursor, currentPackage.target_duration_seconds).note;
  el("message").textContent = "Sahne düzenlemeleri kaydedildi. " + currentPackage.scenes.length + " sahne · tahmini " + formatDuration(cursor) + ".";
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
  el("preview").innerHTML = scenes.map((scene, index) =>
    '<article class="scene-card" data-scene-card="' + scene.scene_number + '">' +
    '<div class="scene-meta">SAHNE ' + scene.scene_number + ' · ' + formatDuration(scene.start_seconds) + ' – ' + formatDuration(scene.end_seconds) + '</div>' +
    '<div class="scene-order-controls"><button class="secondary" type="button" data-scene-move="up" aria-label="Sahneyi yukarı taşı"' + (index === 0 ? ' disabled' : '') + '>↑ Yukarı</button><button class="secondary" type="button" data-scene-move="down" aria-label="Sahneyi aşağı taşı"' + (index === scenes.length - 1 ? ' disabled' : '') + '>↓ Aşağı</button></div>' +
    '<label>Başlık</label><input class="scene-edit-input" data-scene-heading value="' + escapeHtml(scene.heading) + '">' +
    '<label>Sahne geçişi</label><select data-training-transition><option value="fade">Yumuşak geçiş</option><option value="cut">Doğrudan geçiş</option></select>' +
    '<label>Geçiş süresi</label><select data-training-transition-duration><option value="0.25">Hızlı · 0,25 sn</option><option value="0.45" selected>Normal · 0,45 sn</option><option value="0.7">Yavaş · 0,70 sn</option></select>' +
    '<label>Kamera hareketi</label><select data-training-camera-motion><option value="zoom-in" selected>Yavaş yakınlaşma</option><option value="zoom-out">Yavaş uzaklaşma</option><option value="pan">Yatay kaydırma</option><option value="none">Sabit görüntü</option></select>' +
    '<label>Sahne türü</label><select data-scene-type>' + ["Giriş","Tanım","Açıklama","Örnek","Uyarı","Sonuç","Özet"].map(type => '<option' + (type === scene.scene_type ? ' selected' : '') + '>' + type + '</option>').join("") + '</select>' +
    '<label>Varsayılan konuşmacı</label><select data-scene-voice><option value="kadin_1"' + ((scene.voiceId || "kadin_1") === "kadin_1" ? ' selected' : '') + '>Kadın 1</option><option value="erkek_4"' + (scene.voiceId === "erkek_4" ? ' selected' : '') + '>Erkek 4</option><option value="erkek_3"' + (scene.voiceId === "erkek_3" ? ' selected' : '') + '>Erkek 3</option><option value="erkek_2"' + (scene.voiceId === "erkek_2" ? ' selected' : '') + '>Erkek 2</option><option value="erkek_1"' + (scene.voiceId === "erkek_1" ? ' selected' : '') + '>Erkek 1</option><option value="kadin_4"' + (scene.voiceId === "kadin_4" ? ' selected' : '') + '>Kadın 4</option><option value="kadin_2"' + (scene.voiceId === "kadin_2" ? ' selected' : '') + '>Kadın 2</option><option value="erkek_5"' + (scene.voiceId === "erkek_5" ? ' selected' : '') + '>Erkek 5</option><option value="kadin_3"' + (scene.voiceId === "kadin_3" ? ' selected' : '') + '>Kadın 3</option></select>' +
    '<label>Anlatım metni</label><textarea class="scene-edit-text" data-scene-narration rows="4">' + escapeHtml(scene.narration) + '</textarea>' +
    '<strong class="scene-render-title" hidden>' + escapeHtml(scene.heading) + '</strong><p data-render-narration hidden>' + escapeHtml(scene.narration) + '</p><small data-scene-stats>' + scene.word_count + ' kelime · yaklaşık ' + scene.estimated_seconds + ' sn</small>' +
    '<div class="scene-suggestion"><b>Görsel önerisi</b><p data-scene-visual-direction>' + escapeHtml(scene.visual_direction) + '</p></div>' +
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
el("preview").addEventListener("click", event => {
  const button = event.target.closest("[data-scene-move]");
  if (!button) return;
  const card = button.closest("[data-scene-card]");
  if (!card) return;
  if (button.dataset.sceneMove === "up" && card.previousElementSibling) {
    el("preview").insertBefore(card, card.previousElementSibling);
  } else if (button.dataset.sceneMove === "down" && card.nextElementSibling) {
    el("preview").insertBefore(card.nextElementSibling, card);
  } else {
    return;
  }
  refreshPackageFromEditor();
  [...el("preview").querySelectorAll("[data-scene-move]")].forEach(control => {
    const item = control.closest("[data-scene-card]");
    control.disabled = control.dataset.sceneMove === "up" ? !item.previousElementSibling : !item.nextElementSibling;
  });
});
el("preview").addEventListener("input", event => {
  if (event.target.matches("[data-scene-heading]")) {
    const strong = event.target.closest("[data-scene-card]")?.querySelector("strong");
    if (strong) strong.textContent = event.target.value;
  }
  if (event.target.matches("[data-scene-narration]")) {
    const paragraph = event.target.closest("[data-scene-card]")?.querySelector("p[data-render-narration]");
    if (paragraph) paragraph.textContent = event.target.value;
  }
  if (event.target.matches("[data-scene-heading],[data-scene-narration]")) refreshPackageFromEditor();
});
el("preview").addEventListener("change", event => {
  if (event.target.matches("[data-scene-type],[data-scene-voice]")) refreshPackageFromEditor();
});
el("download").addEventListener("click", downloadJson);
el("downloadSrt").addEventListener("click", downloadSrt);
el("downloadVisualBrief").addEventListener("click", downloadVisualBrief);
