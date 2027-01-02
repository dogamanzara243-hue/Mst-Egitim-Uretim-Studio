// Enpe AI TTS browser engine, isolated from the existing EMA engine.
const BASE = "https://huggingface.co/Enpeai/enpe-ai-tts/resolve/main";
const ORT_URL = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.wasm.min.js";
const ENGINES = new Map();
let ortPromise;
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
export const ENPE_VOICES = Object.freeze([
  { id: "kadin_1", label: "Kadın 1" }, { id: "erkek_4", label: "Erkek 4" },
  { id: "erkek_3", label: "Erkek 3" }, { id: "erkek_2", label: "Erkek 2" },
  { id: "erkek_1", label: "Erkek 1" }, { id: "kadin_4", label: "Kadın 4" },
  { id: "kadin_2", label: "Kadın 2" }, { id: "erkek_5", label: "Erkek 5" },
  { id: "kadin_3", label: "Kadın 3" }
]);
export const ENPE_MODES = Object.freeze({
  turbo6: { directory: "onnx_turbo_6adim", steps: 6, cfgScale: 1.0 },
  studio10: { directory: "onnx_studio", steps: 10, cfgScale: 1.65 },
  studio14: { directory: "onnx_studio", steps: 14, cfgScale: 1.65 },
  studio16: { directory: "onnx_studio", steps: 16, cfgScale: 1.65 }
});
async function getOrt() {
  if (globalThis.ort?.InferenceSession) return globalThis.ort;
  if (!ortPromise) ortPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = ORT_URL; script.async = true;
    script.onload = () => globalThis.ort?.InferenceSession ? resolve(globalThis.ort) : reject(new Error("ONNX Runtime yüklenemedi."));
    script.onerror = () => reject(new Error("ONNX Runtime CDN bağlantısı başarısız."));
    document.head.appendChild(script);
  }).then(runtime => {
    runtime.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
    runtime.env.wasm.numThreads = 1; runtime.env.wasm.proxy = false; return runtime;
  }).catch(error => { ortPromise = null; throw error; });
  return ortPromise;
}
async function fetchBuf(url) {
  let cache = null;
  try { if ("caches" in globalThis) cache = await caches.open("enpe-ai-tts-cache-v1"); } catch {}
  const hit = await cache?.match(url).catch(() => null);
  if (hit) return hit.arrayBuffer();
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} HTTP ${response.status}`);
  const buffer = await response.arrayBuffer();
  try { await cache?.put(url, new Response(buffer.slice(0))); } catch {}
  return buffer;
}
// Release inactive model sessions before loading another quality preset to limit mobile memory use.
export async function releaseEnpeModelsExcept(mode) {
  const keepDirectory = ENPE_MODES[mode]?.directory;
  for (const [directory, engine] of ENGINES) {
    if (directory === keepDirectory) continue;
    for (const session of [engine.enc, engine.dec, engine.voc]) {
      try { await session.release(); } catch {}
    }
    ENGINES.delete(directory);
  }
}
// Create ONNX sessions transactionally: if any model fails, release the sessions already opened.
export async function createSessionsSafely(createSession, models, options) {
  const sessions = [];
  try {
    for (const model of models) sessions.push(await createSession(model, options));
    return sessions;
  } catch (error) {
    await Promise.all(sessions.map(async session => {
      try { await session.release(); } catch {}
    }));
    throw error;
  }
}
async function loadEngine(directory, onProgress = () => {}) {
  if (ENGINES.has(directory)) return ENGINES.get(directory);
  const ort = await getOrt();
  onProgress("config", 0.05);
  const cfgBuffer = await fetchBuf(`${BASE}/${directory}/config.json`);
  const cfg = JSON.parse(new TextDecoder().decode(cfgBuffer));
  onProgress("encoder", 0.2); const encBuffer = await fetchBuf(`${BASE}/${directory}/encoder.onnx`);
  onProgress("decoder", 0.45); const decBuffer = await fetchBuf(`${BASE}/${directory}/decoder_step.onnx`);
  onProgress("vocos", 0.7); const vocBuffer = await fetchBuf(`${BASE}/${directory}/vocos_spec.onnx`);
  onProgress("onnx", 0.82); await tick();
  const options = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
  const [enc, dec, voc] = await createSessionsSafely(
    (buffer, sessionOptions) => ort.InferenceSession.create(new Uint8Array(buffer), sessionOptions),
    [encBuffer, decBuffer, vocBuffer],
    options
  );
  const stoi = Object.fromEntries(cfg.vocab.map((character, index) => [character, index]));
  const engine = { cfg, enc, dec, voc, stoi, mean: new Float32Array(cfg.mel_mean), std: new Float32Array(cfg.mel_std), ort };
  ENGINES.set(directory, engine); onProgress("ready", 1); return engine;
}
const ONES = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const TENS = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
const HAT = { "harika":"hârika", "harikalar":"hârikalar", "harikaydı":"hârikaydı", "hikaye":"hikâye", "hikayesi":"hikâyesi", "rüzgar":"rüzgâr", "rüzgarı":"rüzgârı", "kağıt":"kâğıt", "mekan":"mekân", "imkan":"imkân", "imkansız":"imkânsız", "kamil":"kâmil", "katip":"kâtip", "kabus":"kâbus", "dükkan":"dükkân", "zeka":"zekâ", "lazım":"lâzım", "ahlak":"ahlâk", "istiklal":"istiklâl", "inkar":"inkâr", "hakim":"hâkim", "mahkum":"mahkûm", "malum":"malûm", "sükunet":"sükûnet", "şahane":"şâhane" };
const HAT_RE = new RegExp(`(^|[^a-zçğıöşüâîû])(${Object.keys(HAT).sort((a,b)=>b.length-a.length).join("|")})(?=[^a-zçğıöşüâîû]|$)`, "g");
const ABBR = { dr:"doktor", prof:"profesör", doç:"doçent", av:"avukat", vb:"ve benzeri", vs:"vesaire", örn:"örneğin", no:"numara" };
function u1000(n) {
  const p=[], h=Math.floor(n/100), r=n%100;
  if(h===1)p.push("yüz"); else if(h>1)p.push(ONES[h]+" yüz");
  const t=Math.floor(r/10), o=r%10; if(t)p.push(TENS[t]); if(o)p.push(ONES[o]); return p.join(" ");
}
function n2w(n) {
  if(!Number.isFinite(n)||n===0)return "sıfır";
  const sc=[[1e9,"milyar"],[1e6,"milyon"],[1e3,"bin"],[1,""]], p=[]; let rem=Math.floor(Math.abs(n));
  for(const [s,nm] of sc){const q=Math.floor(rem/s);rem%=s;if(!q)continue;p.push(s===1000&&q===1?"bin":(u1000(q)+(nm?" "+nm:"")).trim());}
  return p.join(" ");
}
function frac2w(f){let z=0;while(z<f.length&&f[z]==="0")z++;if(z===f.length)return "sıfır";return ("sıfır ".repeat(z)+n2w(Number(f.slice(z)))).trim();}
function normTr(text) {
  let s=String(text||"").trim().replace(/’/g,"'").replace(/[–—]/g,"-").replace(/…/g,"...");
  s=s.replace(/\b(dr|prof|doç|av|vb|vs|örn|no)\./gi,(_,a)=>(ABBR[a.toLowerCase()]||a)+" ");
  s=s.replace(/\b(\d{1,3})(?:\.(\d{3}))+\b/g,m=>m.replace(/\./g,""));
  s=s.replace(/\b(\d{1,2}):(\d{2})\b/gu,(_,a,b)=>n2w(Number(a))+(b==="00"?"":" "+frac2w(b)));
  s=s.replace(/%\s*(\d+)(?:[.,](\d+))?/g,(_,a,b)=>"yüzde "+n2w(Number(a))+(b?" virgül "+frac2w(b):""));
  s=s.replace(/\b(\d+)([,.])(\d+)\b/g,(_,a,sp,b)=>n2w(Number(a))+(sp==="."?" nokta ":" virgül ")+frac2w(b));
  s=s.replace(/\b\d{1,12}\b/g,m=>n2w(Number(m)));
  s=s.replace(/İ/g,"i").replace(/I/g,"ı").replace(/Â/g,"â").replace(/Î/g,"î").replace(/Û/g,"û").toLowerCase();
  s=s.replace(HAT_RE,(_,p,w)=>p+(HAT[w]||w));
  return s.replace(/[^a-zçğıöşüâîû .,!?;:\-'']/g," ").replace(/\s+/g," ").trim();
}
function splitSents(raw,maxC=165) {
  const out=[];
  for(const line of String(raw||"").split(/\r?\n+/).map(l=>l.trim()).filter(Boolean)){
    for(let p of (line.match(/[^.!?…]+(?:[.!?…]+)?|[^.!?…]+$/g)||[line])){
      p=p.trim();
      while(p.length>maxC){let cut=p.lastIndexOf(", ",maxC);if(cut<45)cut=p.lastIndexOf(" ",maxC);cut=cut>=40?cut+1:maxC;out.push(p.slice(0,cut).trim());p=p.slice(cut).trim();}
      if(p)out.push(p);
    }
  }
  return out;
}
const N_FFT=1024,HOP=256,N_BINS=513,HANN=new Float32Array(N_FFT);
for(let n=0;n<N_FFT;n++)HANN[n]=0.5*(1-Math.cos(2*Math.PI*n/N_FFT));
function ifft1024(re,im) {
  let j=0;
  for(let i=1;i<N_FFT;i++){let b=N_FFT>>1;while(j&b){j^=b;b>>=1;}j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let len=2;len<=N_FFT;len<<=1){const h=len>>1,a=2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);
    for(let i=0;i<N_FFT;i+=len){let cr=1,ci=0;for(let k=0;k<h;k++){const ur=re[i+k],ui=im[i+k],vr=re[i+k+h],vi=im[i+k+h],tr=vr*cr-vi*ci,ti=vr*ci+vi*cr;re[i+k]=ur+tr;im[i+k]=ui+ti;re[i+k+h]=ur-tr;im[i+k+h]=ui-ti;const nr=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=nr;}}
  }
  for(let i=0;i<N_FFT;i++)re[i]/=N_FFT;
}
function istft(mag,cp,sp,T) {
  const L=N_FFT+(T-1)*HOP,y=new Float64Array(L),ws=new Float64Array(L),re=new Float64Array(N_FFT),im=new Float64Array(N_FFT);
  for(let t=0;t<T;t++){for(let k=0;k<N_BINS;k++){const idx=k*T+t,m=mag[idx];re[k]=m*cp[idx];im[k]=m*sp[idx];}
    for(let k=1;k<N_BINS-1;k++){re[N_FFT-k]=re[k];im[N_FFT-k]=-im[k];}ifft1024(re,im);const off=t*HOP;
    for(let n=0;n<N_FFT;n++){const w=HANN[n];y[off+n]+=re[n]*w;ws[off+n]+=w*w;}
  }
  const pad=N_FFT>>1,fl=Math.max(L-2*pad,0),wav=new Float32Array(fl);let pk=0;
  for(let i=0;i<fl;i++){const d=ws[i+pad],v=d>1e-8?y[i+pad]/d:0;wav[i]=v;if(Math.abs(v)>pk)pk=Math.abs(v);}
  const g=pk>0.92?0.92/pk:1,tn=Math.tanh(0.95);
  for(let i=0;i<fl;i++)wav[i]=Math.tanh(wav[i]*g*0.95)/tn;
  const fi=Math.min(140,fl>>2),fo=Math.min(260,fl>>2);
  for(let i=0;i<fi;i++)wav[i]*=i/fi;for(let i=0;i<fo;i++)wav[fl-1-i]*=i/fo;return wav;
}
function randn(len,sc) {
  const a=new Float32Array(len);
  for(let i=0;i<len;i+=2){const r=Math.sqrt(-2*Math.log(Math.max(1e-7,Math.random())))*sc,th=2*Math.PI*Math.random();a[i]=r*Math.cos(th);if(i+1<len)a[i+1]=r*Math.sin(th);}
  return a;
}
async function synthChunk(eng,txt,spkId,steps,cfgScale,speed,onStep) {
  const ort=eng.ort;let norm=normTr(txt),lt=norm.replace(/[^a-zçğıöşüâîû ]/g,"").trim();
  if(lt.length>0&&lt.length<18&&!lt.includes(" ")){norm=", "+norm.replace(/^[,.\s]+/,"");if(!/[.!?]$/.test(norm))norm+=".";}
  const ids=[];for(const ch of norm)if(eng.stoi[ch]!==undefined)ids.push(eng.stoi[ch]);if(!ids.length)return new Float32Array(0);
  const encOut=await eng.enc.run({tokens:new ort.Tensor("int64",BigInt64Array.from(ids.map(BigInt)),[1,ids.length]),spk_id:new ort.Tensor("int64",BigInt64Array.from([BigInt(spkId)]),[1])});
  const muX=encOut.mu_x.data,logD=encOut.log_dur.data,spkD=new Float32Array(encOut.spk_dec.data),spkDims=encOut.spk_dec.dims,durs=new Int32Array(ids.length);let Ty=0;
  for(let i=0;i<ids.length;i++){const d=Math.max(1,Math.round(Math.exp(logD[i])/Math.max(speed,0.5)));durs[i]=d;Ty+=d;}
  const nM=100,muY=new Float32Array(nM*Ty);let tp=0;
  for(let i=0;i<ids.length;i++){const d=durs[i],bx=i*nM;for(let r=0;r<d;r++){for(let c=0;c<nM;c++)muY[c*Ty+tp]=muX[bx+c];tp++;}}
  const muT=new ort.Tensor("float32",muY,[1,nM,Ty]),zMu=new ort.Tensor("float32",new Float32Array(nM*Ty),[1,nM,Ty]),spT=new ort.Tensor("float32",spkD,spkDims),zSp=new ort.Tensor("float32",new Float32Array(spkD.length),spkDims);
  const swayS=eng.cfg.sway_s!==undefined?Number(eng.cfg.sway_s):-0.7,ts=new Float32Array(steps+1);
  for(let i=0;i<=steps;i++){const u=i/steps;ts[i]=u+swayS*(Math.cos(0.5*Math.PI*u)-1+u);}ts[0]=0;ts[steps]=1;
  let x=randn(nM*Ty,0.667);
  for(let s=0;s<steps;s++){onStep(s+1,steps);await tick();const tT=new ort.Tensor("float32",new Float32Array([ts[s]]),[1]),dt=ts[s+1]-ts[s],xT=new ort.Tensor("float32",x,[1,nM,Ty]),vc=(await eng.dec.run({x_t:xT,mu_y:muT,t:tT,spk_dec:spT})).vel.data;
    if(cfgScale===1.0){for(let i=0;i<x.length;i++)x[i]+=dt*vc[i];}
    else{const vu=(await eng.dec.run({x_t:xT,mu_y:zMu,t:tT,spk_dec:zSp})).vel.data;for(let i=0;i<x.length;i++)x[i]+=dt*(vu[i]+cfgScale*(vc[i]-vu[i]));}
  }
  const mel=new Float32Array(nM*Ty);
  for(let c=0;c<nM;c++){const m=eng.mean[c],sd=eng.std[c],row=c*Ty;for(let t=0;t<Ty;t++){let v=x[row+t];if(v>4.5)v=4.5;else if(v< -4.5)v=-4.5;mel[row+t]=v*sd+m;}}
  const vo=await eng.voc.run({mel:new ort.Tensor("float32",mel,[1,nM,Ty])});return istft(vo.mag.data,vo.cos_p.data,vo.sin_p.data,Ty);
}
export class EnpeTTS {
  constructor(engine,mode){this.engine=engine;this.mode=mode;}
  static async load(mode="turbo6",onProgress=()=>{}){const preset=ENPE_MODES[mode];if(!preset)throw new Error("Geçersiz Enpe üretim modu.");const engine=await loadEngine(preset.directory,onProgress);return new EnpeTTS(engine,preset);}
  async synthesize(text,voiceId="kadin_1",{speed=1,onProgress=()=>{}}={}){
    const speakerId=this.engine.cfg.voice_map[voiceId];if(!Number.isInteger(speakerId))throw new Error(`Modelde ${voiceId} ses profili bulunamadı.`);
    const sentences=splitSents(text,165),chunks=[];
    for(let index=0;index<sentences.length;index++){const audio=await synthChunk(this.engine,sentences[index],speakerId,this.mode.steps,this.mode.cfgScale,speed,(step,total)=>onProgress({sentence:index+1,sentences:sentences.length,step,total}));if(audio.length)chunks.push(audio);}
    const rate=this.engine.cfg.sample_rate||24000,gap=Math.round(rate*0.22),length=chunks.reduce((sum,chunk)=>sum+chunk.length,0)+Math.max(0,chunks.length-1)*gap,samples=new Float32Array(length);let offset=0;
    chunks.forEach((chunk,index)=>{samples.set(chunk,offset);offset+=chunk.length+(index<chunks.length-1?gap:0);});
    return {samples,sampleRate:rate,duration:samples.length/rate};
  }
}
