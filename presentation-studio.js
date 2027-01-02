import { createSlideTimeline, updateSlideDuration, updateSlideSettings, moveSlide, getTimelineDuration, addSlide, removeSlide } from "./presentation-timeline.mjs";
import { formatPdfPageProgress } from "./presentation-import.mjs";
import { getFadeThroughBackground, getScheduledSlideAudioTime, getNarratedSlides, getSlideAudioStart, getSupportedRecorderMimeTypes, startRecorder } from "./presentation-render.mjs";
import { getSlideVoiceStatus } from "./slide-voice-status.mjs";

const $ = id => document.getElementById(id);
const fileInput = $("presentationFile");
const statusNode = $("presentationStatus");
const workspace = $("presentationWorkspace");
const timelineNode = $("presentationTimeline");
const previewCanvas = $("presentationPreview");
const previewContext = previewCanvas.getContext("2d");
let timeline = [];
let selectedSlide = 0;
let commonAudioFile = null;
let renderToken = 0;
let lastVideoUrl = null;
let busy = false;

function status(message, error = false) {
  statusNode.textContent = message;
  statusNode.dataset.state = error ? "error" : "info";
}

function formatTime(seconds) {
  const value = Math.max(0, Math.round(seconds));
  return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
}

function safeText(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

async function loadPdf(file) {
  const pdfjs = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
  const pdfDocument = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  if (pdfDocument.numPages > 100) throw new Error("İlk sürüm en fazla 100 sayfayı destekler.");
  const canvases = [];
  for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber++) {
    status(formatPdfPageProgress(pageNumber, pdfDocument.numPages));
    const page = await pdfDocument.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(1.5, 1280 / base.width) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    canvases.push(canvas);
  }
  return canvases;
}

async function loadPptx(file) {
  const { PptxRenderer } = await import("./vendor/pptx-browser/src/index.js");
  const renderer = new PptxRenderer();
  try {
    await renderer.load(file, (progress, message) => status("PowerPoint hazırlanıyor: " + message + " " + Math.round(progress * 100) + "%"));
    if (renderer.slideCount > 100) throw new Error("İlk sürüm en fazla 100 slaytı destekler.");
    return await renderer.renderAllSlides(960);
  } finally {
    renderer.destroy();
  }
}

async function importPresentation(file) {
  if (!file) return;
  const extension = file.name.toLowerCase().split(".").pop();
  if (!["pdf", "pptx"].includes(extension)) throw new Error("Yalnızca PDF ve PPTX dosyaları desteklenir.");
  if (file.size > 50 * 1024 * 1024) throw new Error("Dosya 50 MB sınırını aşıyor. Daha küçük bir dosya deneyin.");
  if (!file.size) throw new Error("Dosya boş görünüyor.");
  status("Sunum okunuyor. Bu işlem cihazınızda yapılır…");
  let canvases;
  if (extension === "pdf") canvases = await loadPdf(file);
  else canvases = await loadPptx(file);
  if (!canvases.length) throw new Error("Dosyada görüntülenebilir slayt bulunamadı.");
  timeline = createSlideTimeline(canvases.map((canvas, index) => ({
    id: "slide-" + (index + 1),
    title: "Slayt " + (index + 1),
    source: canvas
  })), 30);
  selectedSlide = 0;
  workspace.hidden = false;
  $("presentationCount").textContent = canvases.length + " slayt · " + extension.toUpperCase();
  renderTimeline();
  showSlide(0);
  updateTotal();
  status("Sunum hazır. Her slaytın süresini ve geçişini ayrı ayrı düzenleyebilirsiniz.");
}

function showSlide(index) {
  if (!timeline.length) return;
  selectedSlide = Math.max(0, Math.min(timeline.length - 1, index));
  const slide = timeline[selectedSlide].source;
  previewCanvas.width = slide.width;
  previewCanvas.height = slide.height;
  previewContext.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
  previewContext.drawImage(slide, 0, 0);
  $("presentationCurrent").textContent = "Slayt " + (selectedSlide + 1) + " / " + timeline.length;
  $("presentationPrev").disabled = selectedSlide === 0;
  $("presentationNext").disabled = selectedSlide === timeline.length - 1;
}

function renderTimeline() {
  timelineNode.innerHTML = timeline.map((slide, index) => {
    const thumb = slide.source.toDataURL("image/jpeg", 0.65);
    const voiceStatus = getSlideVoiceStatus(slide.voiceStatus, Boolean(slide.audioBlob), slide.audioDurationSeconds);
    return '<article class="presentation-slide-row" data-slide-row="' + safeText(slide.id) + '">' +
      '<img class="presentation-slide-thumb" src="' + thumb + '" alt="Slayt ' + (index + 1) + '" loading="lazy">' +
      '<div><div class="presentation-slide-fields">' +
      '<label class="slide-title">Slayt başlığı<input data-slide-title value="' + safeText(slide.title) + '"></label>' +
      '<label class="slide-duration-control"><span>Süre: <output data-slide-duration-value>' + slide.durationSeconds + ' sn</output></span><input data-slide-duration type="range" min="1" max="600" step="1" value="' + slide.durationSeconds + '" aria-label="Slayt süresi saniye"></label>' +
      '<label>Geçiş<select data-slide-transition><option value="fade"' + (slide.transition === "fade" ? " selected" : "") + '>Yumuşak geçiş</option><option value="cut"' + (slide.transition === "cut" ? " selected" : "") + '>Doğrudan kesme</option></select></label>' +
      '<label class="slide-title">Anlatım metni (hazırlık)<textarea data-slide-narration rows="2">' + safeText(slide.narration) + '</textarea></label>' +
      '</div><div class="presentation-slide-actions">' +
      '<button class="secondary" type="button" data-slide-preview="' + safeText(slide.id) + '">Önizle</button>' +
      '<button class="secondary" type="button" data-slide-synthesize="' + safeText(slide.id) + '"' + (slide.voiceStatus === "processing" ? " disabled" : "") + '>' + (slide.audioBlob ? '🔊 Sesi yenile' : '🔊 Metni seslendir') + '</button>' +
      '<span class="slide-voice-status" data-state="' + voiceStatus.state + '" role="status" aria-live="polite"><span class="slide-voice-status-icon" aria-hidden="true">' + voiceStatus.symbol + '</span><span>' + voiceStatus.label + '</span></span>' +
      (voiceStatus.durationLabel ? '<strong class="slide-audio-duration" aria-label="' + voiceStatus.durationLabel + '">⏱ ' + voiceStatus.durationLabel + '</strong>' : '') +
      '<button class="secondary" type="button" data-slide-up="' + safeText(slide.id) + '"' + (index === 0 ? " disabled" : "") + '>↑ Yukarı</button>' +
      '<button class="secondary" type="button" data-slide-down="' + safeText(slide.id) + '"' + (index === timeline.length - 1 ? " disabled" : "") + '>↓ Aşağı</button>' +
      '<button class="secondary danger" type="button" data-slide-remove="' + safeText(slide.id) + '"' + (timeline.length === 1 ? " disabled" : "") + '>Slaytı sil</button>' +
      '</div></div></article>';
  }).join("");
}

function updateTotal() {
  $("presentationTotal").textContent = formatTime(getTimelineDuration(timeline));
}

function drawSlide(ctx, source, width, height) {
  const scale = Math.min(width / source.width, height / source.height);
  const drawWidth = source.width * scale;
  const drawHeight = source.height * scale;
  ctx.drawImage(source, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function canvasFit(ctx, source, width, height) {
  ctx.fillStyle = "#101c2c";
  ctx.fillRect(0, 0, width, height);
  drawSlide(ctx, source, width, height);
}

timelineNode.addEventListener("input", event => {
  if (!event.target.matches("[data-slide-duration]")) return;
  const row = event.target.closest("[data-slide-row]");
  const output = row?.querySelector("[data-slide-duration-value]");
  if (output) output.textContent = event.target.value + " sn";
});

timelineNode.addEventListener("change", event => {
  const row = event.target.closest("[data-slide-row]");
  if (!row) return;
  const id = row.dataset.slideRow;
  if (event.target.matches("[data-slide-duration]")) {
    timeline = updateSlideDuration(timeline, id, event.target.value);
    renderTimeline();
    updateTotal();
  } else if (event.target.matches("[data-slide-title]")) {
    timeline = updateSlideSettings(timeline, id, { title: event.target.value });
  } else if (event.target.matches("[data-slide-transition]")) {
    timeline = updateSlideSettings(timeline, id, { transition: event.target.value });
  } else if (event.target.matches("[data-slide-narration]")) {
    timeline = updateSlideSettings(timeline, id, { narration: event.target.value });
  }
});

timelineNode.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.slidePreview) {
    showSlide(timeline.findIndex(slide => slide.id === button.dataset.slidePreview));
  } else if (button.dataset.slideSynthesize) {
    const slide = timeline.find(item => item.id === button.dataset.slideSynthesize);
    if (!slide) return;
    const narration = slide.narration.trim();
    if (!narration) { status("Önce bu slaydın anlatım metnini yazın.", true); return; }
    if (!window.MSTTTS?.synthesizeText) { status("Ses motoru hazır değil. Sayfayı yenileyip tekrar deneyin.", true); return; }
    slide.voiceStatus = "processing";
    renderTimeline();
    try {
      const slideNumber = timeline.indexOf(slide) + 1;
      status("Slayt " + slideNumber + " seslendiriliyor… Motor hazırlanıyor; ilk kullanımda model indirilebilir.");
      const generatedAudio = await window.MSTTTS.synthesizeText(narration, {
        onProgress: info => {
          const row = timelineNode.querySelector('[data-slide-row="' + CSS.escape(slide.id) + '"]');
          const badge = row?.querySelector(".slide-voice-status");
          const label = badge?.querySelector("span:last-child");
          if (!badge || !label) return;
          badge.dataset.state = "processing";
          if (info.phase === "loading") {
            label.textContent = (info.engine || "Ses") + " modeli yükleniyor · " + Math.round((info.progress || 0) * 100) + "%";
          } else if (info.phase === "synthesis-step" && info.detail?.total) {
            label.textContent = "Ses sentezleniyor · " + info.detail.step + "/" + info.detail.total;
          } else if (info.phase === "synthesis") {
            label.textContent = "Ses motoru çalışıyor…";
          } else if (info.phase === "scene-ready") {
            label.textContent = "Ses tamamlanıyor…";
          }
        }
      });
      slide.audioBlob = generatedAudio;
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const decoded = await audioContext.decodeAudioData(await slide.audioBlob.arrayBuffer());
      await audioContext.close();
      slide.audioDurationSeconds = decoded.duration;
      const suggestedDuration = Math.max(1, Math.ceil(decoded.duration));
      slide.voiceStatus = "ready";
      renderTimeline();
      status("Slayt " + (timeline.findIndex(item => item.id === slide.id) + 1) + " için ses hazır. Konuşma süresi yaklaşık " + suggestedDuration + " saniye. Slaytın kalma süresini aşağıdaki süre ayarından kendiniz belirleyebilirsiniz.");
    } catch (error) {
      console.error(error);
      slide.audioBlob = null;
      slide.audioDurationSeconds = null;
      slide.voiceStatus = "error";
      renderTimeline();
      status("Slayt seslendirilemedi: " + (error.message || error), true);
    }
  } else if (button.dataset.slideRemove) {
    if (timeline.length <= 1) { status("En az bir slayt kalmalıdır.", true); return; }
    timeline = removeSlide(timeline, button.dataset.slideRemove);
    selectedSlide = Math.min(selectedSlide, timeline.length - 1);
    renderTimeline(); showSlide(selectedSlide); updateTotal();
    $("presentationCount").textContent = timeline.length + " slayt · Düzenlendi";
  } else if (button.dataset.slideUp || button.dataset.slideDown) {
    const id = button.dataset.slideUp || button.dataset.slideDown;
    const index = timeline.findIndex(slide => slide.id === id);
    timeline = moveSlide(timeline, id, index + (button.dataset.slideUp ? -1 : 1));
    renderTimeline();
    showSlide(timeline.findIndex(slide => slide.id === id));
  }
});


async function imageFileToSlideCanvas(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#101c2c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(canvas.width / bitmap.width, canvas.height / bitmap.height);
  const width = bitmap.width * scale;
  const height = bitmap.height * scale;
  ctx.drawImage(bitmap, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  bitmap.close?.();
  return canvas;
}

$("presentationAddSlides").addEventListener("change", async event => {
  const files = [...(event.target.files || [])].filter(file => file.type.startsWith("image/"));
  if (!files.length) return;
  try {
    for (const file of files) {
      const source = await imageFileToSlideCanvas(file);
      timeline = addSlide(timeline, { id: "added-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), title: file.name.replace(/\\.[^.]+$/, ""), source });
    }
    selectedSlide = timeline.length - 1;
    workspace.hidden = false;
    renderTimeline();
    showSlide(selectedSlide);
    updateTotal();
    $("presentationCount").textContent = timeline.length + " slayt · Düzenlendi";
    status(files.length + " görsel slayt olarak eklendi. Sıralamasını ve süresini düzenleyebilirsiniz.");
  } catch (error) {
    console.error(error);
    status("Görsel slayt olarak eklenemedi: " + (error.message || error), true);
  } finally {
    event.target.value = "";
  }
});

async function createPresentationVideo() {
  if (busy || !timeline.length) return;
  const RecorderClass = window.MediaRecorder;
  const hasAudio = Boolean(commonAudioFile || getNarratedSlides(timeline).length);
  const mimeTypes = getSupportedRecorderMimeTypes(RecorderClass?.isTypeSupported?.bind(RecorderClass), hasAudio);
  if (!RecorderClass || !HTMLCanvasElement.prototype.captureStream) {
    status("Bu tarayıcı video kaydını desteklemiyor. Güncel Chrome deneyin.", true);
    return;
  }
  busy = true;
  const button = $("renderPresentationVideo");
  button.disabled = true;
  const progress = $("presentationProgress");
  progress.hidden = false;
  progress.max = 100;
  progress.value = 1;
  let audioContext, stream, recorder;
  let currentStage = "Video hazırlığı";
  const setStage = (value, message) => {
    currentStage = message;
    progress.value = value;
    status(message);
  };
  const waitFor = (promise, label, timeoutMs = 30000) => Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label + " zaman aşımına uğradı. Daha kısa ses dosyasıyla tekrar deneyin.")), timeoutMs))
  ]);
  try {
    setStage(3, "Video hazırlanıyor: görüntü alanı kuruluyor…");
    const width = 1280, height = 720;
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Video çizim alanı açılamadı.");
    const videoStream = canvas.captureStream(24);
    const tracks = [...videoStream.getVideoTracks()];
    const narratedSlides = getNarratedSlides(timeline);
    const audioSources = [];
    const audioCount = narratedSlides.length + (commonAudioFile ? 1 : 0);
    if (audioCount) {
      setStage(5, "Ses motoru başlatılıyor…");
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("Bu tarayıcı ses birleştirmeyi desteklemiyor.");
      audioContext = new AudioContextClass();
      await waitFor(audioContext.resume(), "Ses motorunu başlatma", 12000);
      const destination = audioContext.createMediaStreamDestination();
      let decodedCount = 0;
      if (commonAudioFile) {
        setStage(7, "Ortak ses dosyası çözümleniyor…");
        const decoded = await waitFor(audioContext.decodeAudioData(await commonAudioFile.arrayBuffer()), "Ortak ses dosyasını okuma");
        const source = audioContext.createBufferSource();
        source.buffer = decoded;
        source.connect(destination);
        audioSources.push(source);
        decodedCount++;
        setStage(7 + Math.round(decodedCount / audioCount * 8), "Ses dosyası hazırlandı (" + decodedCount + "/" + audioCount + ")…");
      }
      for (const slide of narratedSlides) {
        decodedCount++;
        setStage(7 + Math.round((decodedCount - 1) / audioCount * 8), "Slayt sesi hazırlanıyor (" + decodedCount + "/" + audioCount + ")…");
        const decoded = await waitFor(audioContext.decodeAudioData(await slide.audioBlob.arrayBuffer()), "Slayt sesini okuma");
        const source = audioContext.createBufferSource();
        source.buffer = decoded;
        source.connect(destination);
        audioSources.push({ source, startSeconds: getSlideAudioStart(slide) });
        setStage(7 + Math.round(decodedCount / audioCount * 8), "Slayt sesleri hazırlandı (" + decodedCount + "/" + audioCount + ")…");
      }
      tracks.push(...destination.stream.getAudioTracks());
    } else {
      setStage(15, "Ses eklenmedi. Sessiz slayt videosu hazırlanıyor…");
    }
    stream = new MediaStream(tracks);
    if (!stream.getVideoTracks().length) throw new Error("Video görüntü akışı başlatılamadı.");
    const recorderOptions = { videoBitsPerSecond: 2500000 };
    let recorderError;
    for (const mimeType of mimeTypes) {
      try {
        recorder = new RecorderClass(stream, { ...recorderOptions, mimeType });
        break;
      } catch (error) {
        recorderError = error;
      }
    }
    if (!recorder) {
      try { recorder = new RecorderClass(stream, recorderOptions); }
      catch (error) { throw new Error("Sesli video kaydedicisi başlatılamadı: " + (error.message || recorderError?.message || error)); }
    }
    const chunks = [];
    recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
    const stopped = new Promise((resolve, reject) => {
      recorder.addEventListener("stop", resolve, { once: true });
      recorder.addEventListener("error", () => reject(new Error("Kayıt sırasında hata oluştu.")), { once: true });
    });
    const total = getTimelineDuration(timeline);
    if (!(total > 0)) throw new Error("Video süresi geçersiz. Slayt sürelerini kontrol edin.");
    setStage(16, "Kayıt başlatılıyor…");
    startRecorder(recorder, 1000);
    setStage(17, "Kayıt başladı. Slaytlar videoya aktarılıyor…");
    const audioStartAt = audioContext ? audioContext.currentTime + 0.08 : 0;
    for (const item of audioSources) {
      if (item.source) item.source.start(getScheduledSlideAudioTime(audioStartAt, { startSeconds: item.startSeconds }));
      else item.start(audioStartAt);
    }
    const start = performance.now();
    await new Promise((resolve, reject) => {
      let frameCount = 0;
      function frame() {
        try {
          const elapsed = Math.min(total, (performance.now() - start) / 1000);
          let index = timeline.findIndex((slide, i) => elapsed >= slide.startSeconds && (i === timeline.length - 1 || elapsed < timeline[i + 1].startSeconds));
          if (index < 0) index = timeline.length - 1;
          const slide = timeline[index];
          const local = elapsed - slide.startSeconds;
          if (index > 0 && slide.transition === "fade" && local < 0.6) {
            const fade = getFadeThroughBackground(local / 0.6);
            if (fade.oldAlpha > 0) {
              canvasFit(ctx, timeline[index - 1].source, width, height);
              ctx.fillStyle = "#101c2c";
              ctx.globalAlpha = 1 - fade.oldAlpha;
              ctx.fillRect(0, 0, width, height);
              ctx.globalAlpha = 1;
            } else {
              ctx.fillStyle = "#101c2c";
              ctx.fillRect(0, 0, width, height);
              ctx.globalAlpha = fade.newAlpha;
              drawSlide(ctx, slide.source, width, height);
              ctx.globalAlpha = 1;
            }
          } else {
            canvasFit(ctx, slide.source, width, height);
          }
          progress.value = Math.min(99, 16 + Math.round(elapsed / total * 83));
          if (elapsed >= total) { resolve(); return; }
          frameCount++;
          requestAnimationFrame(frame);
        } catch (error) {
          reject(error);
        }
      }
      requestAnimationFrame(frame);
    });
    await new Promise(resolve => setTimeout(resolve, 250));
    setStage(99, "Video dosyası sonlandırılıyor…");
    recorder.stop();
    await waitFor(stopped, "Video kaydını sonlandırma", 15000);
    const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
    if (!blob.size) throw new Error("Video dosyası boş oluştu.");
    window.dispatchEvent(new CustomEvent("mst:video-ready", { detail: {
      blob,
      title: "Sunum videosu · " + (timeline.length || 0) + " slayt",
      source: "presentation"
    }}));
    if (lastVideoUrl) URL.revokeObjectURL(lastVideoUrl);
    lastVideoUrl = URL.createObjectURL(blob);
    const video = $("presentationVideoPreview");
    video.src = lastVideoUrl; video.hidden = false;
    const link = $("downloadPresentationVideo");
    link.href = lastVideoUrl; link.download = "sunum-egitim-videosu.webm"; link.hidden = false;
    progress.value = 100;
    status("Sunum videosu hazır. Çıktı WebM biçimindedir. " + (narratedSlides.length ? narratedSlides.length + " slaytın anlatım sesi" : "Slayt anlatımı olmadan") + (commonAudioFile ? " ve ortak ses" : "") + " videoya eklendi.");
  } catch (error) {
    console.error(error);
    progress.value = Math.max(1, progress.value);
    progress.hidden = false;
    status("Video oluşturulamadı. Son aşama: " + currentStage + " Hata: " + (error?.message || String(error)) + " Tekrar denemeden önce ses dosyasını veya slayt süresini kontrol edin.", true);
  } finally {
    stream?.getTracks().forEach(track => track.stop());
    await audioContext?.close().catch(() => {});
    busy = false;
    button.disabled = false;
  }
}

fileInput.addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try { await importPresentation(file); }
  catch (error) { console.error(error); status("Sunum açılamadı: " + (error.message || error), true); }
});

$("presentationAudio").addEventListener("change", event => {
  commonAudioFile = event.target.files?.[0] || null;
  status(commonAudioFile ? "Ortak ses dosyası eklendi: " + commonAudioFile.name : "Ortak ses dosyası kaldırıldı.");
});

$("presentationPrev").addEventListener("click", () => showSlide(selectedSlide - 1));
$("presentationNext").addEventListener("click", () => showSlide(selectedSlide + 1));
$("renderPresentationVideo").addEventListener("click", createPresentationVideo);
