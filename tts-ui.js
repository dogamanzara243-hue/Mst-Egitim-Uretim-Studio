import { EMA, RATE, wavBlob } from "./tts-engine.js";
const byId = (id) => document.getElementById(id);
const MODEL_BASE = "https://cdn.jsdelivr.net/gh/ozcancelik/ema-lightning-web@a9a688b19badc36486cdc2444ba957bc63ac860e/models/";
let engine = null, audioUrl = null, audioBlob = null, lastSrt = "", cuesForVideo = [], busy = false;
function status(message, error = false) {
  const node = byId("ttsStatus"); node.textContent = message; node.dataset.state = error ? "error" : "info";
}
function timestamp(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000)), h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000), milli = ms % 1000;
  return [h, m, s].map(v => String(v).padStart(2, "0")).join(":") + "," + String(milli).padStart(3, "0");
}
function wrap(text, limit = 42) {
  const lines = []; let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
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
async function loadEngine() {
  if (engine) return engine;
  const backend = navigator.gpu ? "webgpu" : "wasm";
  status("Türkçe ses modeli yükleniyor. İlk kullanımda yaklaşık 30–45 MB indirilebilir…");
  try {
    engine = await EMA.load(backend, MODEL_BASE, (stage, progress) => status(`Ses modeli hazırlanıyor: ${stage} · %${Math.round(progress * 100)}`), "fp16");
  } catch (firstError) {
    if (backend !== "webgpu") throw firstError;
    status("Grafik hızlandırma kullanılamadı; işlemci moduna geçiliyor…");
    engine = await EMA.load("wasm", MODEL_BASE, (stage, progress) => status(`İşlemci modu hazırlanıyor: ${stage} · %${Math.round(progress * 100)}`), "fp16");
  }
  status(engine.backend === "webgpu" ? "Ses modeli hazır · WebGPU" : "Ses modeli hazır · İşlemci (WASM)");
  return engine;
}
async function generate() {
  if (busy) return;
  const sceneTexts = [...document.querySelectorAll("[data-scene-card] [data-scene-narration]")].map(x => x.value.trim()).filter(Boolean);
  const paragraphs = sceneTexts.length ? sceneTexts : byId("script").value.trim().split(/\n+/).map(x => x.trim()).filter(Boolean);
  if (!paragraphs.length) { status("Önce anlatım metnini girin.", true); return; }
  busy = true;
  const button = byId("generateAudio"); button.disabled = true;
  byId("downloadAudio").disabled = true; byId("downloadRealSrt").disabled = true;
  try {
    const model = await loadEngine(), allChunks = [], cues = []; let cursor = 0;
    for (let i = 0; i < paragraphs.length; i++) {
      status(`Seslendiriliyor: ${i + 1}/${paragraphs.length} paragraf…`);
      const parts = [];
      for await (const chunk of model.stream(paragraphs[i], { speed: 1, seed: i + 17 })) parts.push(chunk);
      const samples = parts.reduce((sum, part) => sum + part.length, 0), duration = samples / RATE;
      if (duration <= 0) continue;
      cues.push({ start: cursor, end: cursor + duration, text: paragraphs[i] });
      allChunks.push(...parts); cursor += duration;
      if (i < paragraphs.length - 1) { const silence = new Float32Array(Math.round(RATE * 0.25)); allChunks.push(silence); cursor += silence.length / RATE; }
    }
    if (!allChunks.length) throw new Error("Ses üretilemedi; metni kontrol edin.");
    const wav = wavBlob(allChunks);
    audioBlob = wav;
    cuesForVideo = cues.map(cue => ({ ...cue }));
    window.MSTTTS = { getAudioBlob: () => audioBlob, getCues: () => cuesForVideo.map(cue => ({ ...cue })) };
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(wav); byId("ttsPlayer").src = audioUrl; byId("ttsPlayer").hidden = false;
    lastSrt = cues.map((cue, index) => `${index + 1}\n${timestamp(cue.start)} --> ${timestamp(cue.end)}\n${wrap(cue.text)}`).join("\n\n") + "\n";
    byId("downloadAudio").disabled = false; byId("downloadRealSrt").disabled = false;
    status(`Seslendirme tamamlandı. Gerçek ses süresi: ${Math.floor(cursor / 60)} dk ${Math.round(cursor % 60)} sn. WAV ve ses süresine göre SRT hazır.`);
    byId("downloadAudio").onclick = () => download("mst-egitim-seslendirme.wav", wav);
    byId("downloadRealSrt").onclick = () => download("mst-egitim-altyazi-gercek-sure.srt", new Blob([lastSrt], { type: "text/plain;charset=utf-8" }));
  } catch (error) {
    console.error(error); status(`Seslendirme başarısız: ${error.message || error}`, true);
  } finally { busy = false; button.disabled = false; }
}
byId("generateAudio").addEventListener("click", generate);
