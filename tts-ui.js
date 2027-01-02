import { EMA, RATE, wavBlob as emaWavBlob } from "./tts-engine.js";
import { EnpeTTS, ENPE_VOICES, releaseEnpeModelsExcept } from "./enpe-tts-engine.mjs";
import { synthesizeEnpeScenes } from "./enpe-multi-speaker.mjs";
import { wavBlob as timelineWavBlob } from "./audio-timeline.mjs";
import { getSynthesisProgress } from "./tts-progress.mjs";

const byId = id => document.getElementById(id);
const MODEL_BASE = "https://cdn.jsdelivr.net/gh/ozcancelik/ema-lightning-web@a9a688b19badc36486cdc2444ba957bc63ac860e/models/";
let emaEngine = null, enpeEngines = new Map(), audioUrl = null, previewUrl = null;
let audioBlob = null, lastSrt = "", cuesForVideo = [], subtitleCues = [], busy = false;

function status(message, error = false) {
  const node = byId("ttsStatus");
  node.textContent = message; node.dataset.state = error ? "error" : "info";
}
function timestamp(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000)), h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000), milli = ms % 1000;
  return [h, m, s].map(v => String(v).padStart(2, "0")).join(":") + "," + String(milli).padStart(3, "0");
}
function wrap(text, limit = 42) {
  const lines = []; let line = "";
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (line && (line + " " + word).length > limit) { lines.push(line); line = word; }
    else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line); return lines.join("\n");
}
function download(name, blob) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function sceneList() {
  const cards = [...document.querySelectorAll("[data-scene-card]")];
  if (!cards.length) return byId("script").value.trim().split(/\n+/).map((narration, sceneIndex) => ({ narration: narration.trim(), voiceId: byId("defaultSpeaker")?.value || "kadin_1", sceneIndex })).filter(scene => scene.narration);
  return cards.map((card, sceneIndex) => ({
    narration: card.querySelector("[data-scene-narration]")?.value.trim() || "",
    voiceId: card.querySelector("[data-scene-voice]")?.value || byId("defaultSpeaker")?.value || "kadin_1",
    sceneIndex
  })).filter(scene => scene.narration);
}
async function loadEma(onProgress = () => {}) {
  if (emaEngine) return emaEngine;
  const backend = navigator.gpu ? "webgpu" : "wasm";
  status("EMA Türkçe ses modeli yükleniyor…");
  try {
    emaEngine = await EMA.load(backend, MODEL_BASE, (stage, progress) => {
      status(`EMA modeli hazırlanıyor: ${stage} · %${Math.round(progress * 100)}`);
      onProgress({ phase: "loading", engine: "EMA", stage, progress });
    }, "fp16");
  } catch (firstError) {
    if (backend !== "webgpu") throw firstError;
    status("WebGPU kullanılamadı; EMA işlemci moduna geçiyor…");
    emaEngine = await EMA.load("wasm", MODEL_BASE, (stage, progress) => {
      status(`EMA işlemci modu: ${stage} · %${Math.round(progress * 100)}`);
      onProgress({ phase: "loading", engine: "EMA", stage, progress });
    }, "fp16");
  }
  return emaEngine;
}
async function loadEnpe(mode, onProgress = () => {}) {
  if (!enpeEngines.has(mode)) {
    await releaseEnpeModelsExcept(mode);
    enpeEngines.clear();
    status("Enpe modeli ilk kez indiriliyor. Yaklaşık 88 MB veya daha fazla veri gerekebilir; bağlantıyı kesmeyin…");
    const instance = await EnpeTTS.load(mode, (stage, progress) => {
      status(`Enpe modeli yükleniyor: ${stage} · %${Math.round(progress * 100)}`);
      onProgress({ phase: "loading", engine: "Enpe", stage, progress });
    });
    enpeEngines.set(mode, instance);
  }
  return enpeEngines.get(mode);
}
function updateEngineControls() {
  const enpe = byId("ttsEngine").value === "enpe";
  byId("enpeOptions").hidden = !enpe;
  byId("ttsTitle").textContent = enpe ? "Enpe AI · Çoklu konuşmacı" : "EMA Lightning · Türkçe seslendirme";
}
function updateSpeedLabel() {
  byId("speechSpeedValue").textContent = Number(byId("speechSpeed").value).toFixed(1).replace(".", ",") + "×";
}
function updateVoiceOptions() {
  const select = byId("defaultSpeaker");
  select.innerHTML = ENPE_VOICES.map(voice => `<option value="${voice.id}">${voice.label}</option>`).join("");
}
async function generateEma(scenes, onProgress = () => {}) {
  const model = await loadEma(onProgress), chunks = [], sceneCues = []; let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const narration = scenes[i].narration.replace(/\[\[[a-z0-9_]+\]\]/gi, "").trim();
    if (!narration) continue;
    status(`EMA seslendiriyor: sahne ${i + 1}/${scenes.length}…`);
    onProgress({ phase: "synthesis", sceneIndex: i, total: scenes.length, engine: "EMA" });
    const parts = []; let duration = 0;
    for await (const chunk of model.stream(narration, { speed: 1, seed: i + 17 })) { parts.push(chunk); duration += chunk.length / RATE; }
    if (!parts.length || duration <= 0) continue;
    sceneCues.push({ start: cursor, end: cursor + duration, text: narration, sceneIndex: scenes[i].sceneIndex });
    chunks.push(...parts); cursor += duration;
    onProgress({ phase: "scene-ready", sceneIndex: i, total: scenes.length, duration });
    if (i < scenes.length - 1) { const silence = new Float32Array(Math.round(RATE * 0.22)); chunks.push(silence); cursor += silence.length / RATE; }
  }
  if (!chunks.length) throw new Error("EMA ses üretemedi; metni kontrol edin.");
  return { audioBlob: emaWavBlob(chunks), sampleRate: RATE, duration: cursor, sceneCues, cues: sceneCues };
}
function setOutput(result, engineName) {
  audioBlob = result.audioBlob;
  cuesForVideo = (result.sceneCues || result.cues || []).map(cue => ({ ...cue }));
  subtitleCues = (result.cues || []).map(cue => ({ ...cue }));
  window.MSTTTS = {
    getAudioBlob: () => audioBlob,
    getCues: () => cuesForVideo.map(cue => ({ ...cue })),
    getSubtitleCues: () => subtitleCues.map(cue => ({ ...cue })),
    getSampleRate: () => result.sampleRate,
    synthesizeText: async (text, { onProgress = () => {} } = {}) => {
      const narration = String(text || "").trim();
      if (!narration) throw new Error("Önce slaytın anlatım metnini yazın.");
      if (busy) throw new Error("Başka bir ses işlemi devam ediyor. Biraz bekleyin.");
      busy = true;
      try {
        if (byId("ttsEngine").value === "enpe") {
          const engine = await loadEnpe(byId("enpeMode").value, onProgress);
          const result = await engine.synthesize(narration, byId("defaultSpeaker").value, {
            speed: Number(byId("speechSpeed").value),
            onProgress: detail => onProgress({ phase: "synthesis-step", engine: "Enpe", detail })
          });
          return timelineWavBlob(result.samples, result.sampleRate);
        }
        const result = await generateEma([{ narration, sceneIndex: 0 }], onProgress);
        return result.audioBlob;
      } finally { busy = false; }
    }
  };
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = URL.createObjectURL(audioBlob);
  byId("ttsPlayer").src = audioUrl; byId("ttsPlayer").hidden = false;
  lastSrt = subtitleCues.map((cue, index) => `${index + 1}\n${timestamp(cue.start)} --> ${timestamp(cue.end)}\n${wrap(cue.text)}`).join("\n\n") + "\n";
  byId("downloadAudio").disabled = false; byId("downloadRealSrt").disabled = false;
  byId("downloadAudio").onclick = () => download("mst-egitim-seslendirme.wav", audioBlob);
  byId("downloadRealSrt").onclick = () => download("mst-egitim-altyazi-gercek-sure.srt", new Blob([lastSrt], { type: "text/plain;charset=utf-8" }));
  status(`${engineName} tamamlandı · ${Math.floor(result.duration / 60)} dk ${Math.round(result.duration % 60)} sn · ${result.sampleRate} Hz · WAV ve gerçek süreli SRT hazır.`);
}
async function generate() {
  if (busy) return;
  const scenes = sceneList();
  if (!scenes.length) { status("Önce ders metnini girin veya sahne planını oluşturun.", true); return; }
  busy = true;
  const button = byId("generateAudio"); button.disabled = true;
  byId("downloadAudio").disabled = true; byId("downloadRealSrt").disabled = true;
  // Never let a failed regeneration leave an older recording available to the video renderer.
  audioBlob = null; cuesForVideo = []; subtitleCues = []; lastSrt = "";
  window.MSTTTS = null;
  if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = null; }
  if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
  byId("ttsPlayer").removeAttribute("src"); byId("ttsPlayer").hidden = true; byId("ttsPlayer").load();
  window.dispatchEvent(new CustomEvent("mst:audio-cleared"));
  try {
    if (byId("ttsEngine").value === "enpe") {
      const mode = byId("enpeMode").value, engine = await loadEnpe(mode);
      const result = await synthesizeEnpeScenes({
        scenes, engine, defaultVoice: byId("defaultSpeaker").value,
        speed: Number(byId("speechSpeed").value),
        onProgress: info => {
          if (info.phase === "synthesis" || info.phase === "synthesis-step") {
            const progress = getSynthesisProgress(info);
            const detail = info.detail;
            const stepLabel = detail?.sentences
              ? ` · cümle ${detail.sentence}/${detail.sentences}`
              : "";
            status(`Enpe seslendiriyor: sahne ${info.sceneIndex + 1} · ${info.voiceId} · ${progress.completed}/${progress.total} bölüm · %${progress.percent}${stepLabel}`);
          }
        }
      });
      setOutput(result, "Enpe AI");
    } else {
      const result = await generateEma(scenes);
      setOutput(result, "EMA Lightning");
    }
    window.dispatchEvent(new CustomEvent("mst:audio-ready"));
  } catch (error) {
    console.error(error); status(`Seslendirme başarısız: ${error.message || error}`, true);
  } finally { busy = false; button.disabled = false; }
}
async function previewVoice() {
  if (busy) return;
  busy = true; byId("previewVoice").disabled = true;
  try {
    const engine = await loadEnpe(byId("enpeMode").value);
    const voiceId = byId("defaultSpeaker").value;
    status(`Ses örneği hazırlanıyor: ${voiceId}…`);
    const result = await engine.synthesize("Merhaba. Bu, seçtiğiniz Türkçe ses profilinin kısa bir deneme kaydıdır.", voiceId, { speed: Number(byId("speechSpeed").value) });
    const blob = timelineWavBlob(result.samples, result.sampleRate);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob); byId("ttsPlayer").src = previewUrl; byId("ttsPlayer").hidden = false;
    status(`${voiceId} ses örneği hazır. Ana ders seslendirmesi henüz değiştirilmedi.`);
  } catch (error) { console.error(error); status(`Ses örneği oluşturulamadı: ${error.message || error}`, true); }
  finally { busy = false; byId("previewVoice").disabled = false; }
}
window.MSTTTS = window.MSTTTS || {};
window.MSTTTS.synthesizeText = async (text, { onProgress = () => {} } = {}) => {
  const narration = String(text || "").trim();
  if (!narration) throw new Error("Önce slaytın anlatım metnini yazın.");
  if (busy) throw new Error("Başka bir ses işlemi devam ediyor. Biraz bekleyin.");
  busy = true;
  try {
    if (byId("ttsEngine").value === "enpe") {
      const engine = await loadEnpe(byId("enpeMode").value, onProgress);
      const result = await engine.synthesize(narration, byId("defaultSpeaker").value, {
        speed: Number(byId("speechSpeed").value),
        onProgress: detail => onProgress({ phase: "synthesis-step", engine: "Enpe", detail })
      });
      return timelineWavBlob(result.samples, result.sampleRate);
    }
    const result = await generateEma([{ narration, sceneIndex: 0 }], onProgress);
    return result.audioBlob;
  } finally { busy = false; }
};
updateVoiceOptions();
updateEngineControls();
updateSpeedLabel();
byId("ttsEngine").addEventListener("change", updateEngineControls);
byId("speechSpeed").addEventListener("input", updateSpeedLabel);
byId("previewVoice").addEventListener("click", previewVoice);
byId("generateAudio").addEventListener("click", generate);
