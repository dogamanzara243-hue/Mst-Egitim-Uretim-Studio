import { buildSceneTimings } from "./audio-timeline.mjs";
import { getKenBurnsTransform, getTransitionProgress, normalizeTransitionDuration } from "./scene-motion.mjs";
import { getImageFitRect, getSceneLayout } from "./video-layout.mjs";
import { getActiveSubtitle, isSubtitleEnabled } from "./video-subtitles.mjs";
import { normalizeSubtitleStyle } from "./subtitle-style.mjs";
import { stopRecorderSafely } from "./media-recorder-safety.mjs";
import { getTransitionFrame, normalizeMusicVolume } from "./video-effects.mjs";
const $ = id => document.getElementById(id);
let lastUrl = null, busy = false;

function setStatus(message, error=false) {
  const node=$("videoStatus"); node.textContent=message; node.dataset.state=error?"error":"info";
}
function chooseMime() {
  if (!window.MediaRecorder) return "";
  return ["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]
    .find(type=>MediaRecorder.isTypeSupported(type)) || "";
}
function wrapText(ctx,text,maxWidth) {
  const words=String(text||"").split(/\s+/); const lines=[]; let line="";
  for(const word of words) {
    const test=line?line+" "+word:word;
    if(line && ctx.measureText(test).width>maxWidth){lines.push(line);line=word;} else line=test;
  }
  if(line) lines.push(line); return lines;
}
async function decodeSceneImage(file) {
  if (!file) return null;
  // A rendered preview is already a decoded image; use it directly if mobile
  // browsers cannot turn its blob URL back into a File/Blob.
  if (file.tagName === "IMG" && file.naturalWidth && file.naturalHeight) return file;
  let bitmapError = null;
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch (error) {
      bitmapError = error;
      console.warn("createImageBitmap sahne görselini çözemedi; alternatif yöntem deneniyor.", error);
    }
  }

  const loadWithUrl = async source => {
    const image = new Image();
    image.decoding = "async";
    image.src = source;
    if (typeof image.decode === "function") {
      await image.decode();
    } else {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Görsel tarayıcı tarafından okunamadı."));
      });
    }
    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("Görselin boyutları okunamadı.");
    }
    return image;
  };

  const objectUrl = URL.createObjectURL(file);
  try {
    return await loadWithUrl(objectUrl);
  } catch (urlError) {
    // Some mobile browsers fail to decode object URLs for certain local image types.
    // Retry with a data URL before reporting the file as unusable.
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error("Görsel dosyası okunamadı."));
        reader.readAsDataURL(file);
      });
      return await loadWithUrl(dataUrl);
    } catch (dataError) {
      const detail = dataError?.message || urlError?.message || bitmapError?.message;
      throw new Error("Görsel çözümlenemedi. Dosyayı JPG veya PNG olarak yeniden yükleyin." + (detail ? " (" + detail + ")" : ""));
    }
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function getSceneImageFile(card, sceneNumber, files) {
  // Prefer the edited file held by MSTSceneVisuals. The file input still
  // contains the original upload after rotate/crop operations, so checking it
  // first silently discards the user's edits during video rendering.
  const bridgeFile = files?.get?.(String(sceneNumber)) || files?.get?.(String(card.dataset.sceneCard));
  if (bridgeFile) return bridgeFile;

  const inputFile = card.querySelector("[data-scene-image]")?.files?.[0];
  if (inputFile) return inputFile;

  // The scene preview is the visible source of truth when mobile browsers clear
  // the file input after selection or restore a locally archived image.
  const previewImage = card.querySelector("[data-image-preview] img, .scene-image-preview img");
  if (previewImage?.src) {
    try {
      const response = await fetch(previewImage.src);
      if (!response.ok) throw new Error("Sahne önizleme görseli okunamadı.");
      const blob = await response.blob();
      const type = blob.type || "image/jpeg";
      const extension = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
      return new File([blob], "sahne-" + sceneNumber + "-preview." + extension, { type });
    } catch (error) {
      console.warn("Sahne " + sceneNumber + " önizlemesinden dosya alınamadı; yüklü önizleme doğrudan kullanılacak.", error);
      // Keep the visible image as a last-resort source. drawImage accepts an
      // HTMLImageElement, so rebuilding a File is not required for rendering.
      if (previewImage.complete && previewImage.naturalWidth && previewImage.naturalHeight) {
        return previewImage;
      }
    }
  }
  return null;
}

function drawScene(ctx,scene,image,sceneIndex,total,width,height,elapsed,duration,subtitleText=null,clearBackground=true) {
  if(clearBackground){ctx.fillStyle="#101c2c";ctx.fillRect(0,0,width,height);}
  const layout=getSceneLayout(width,height);
  const {margin,imageY,imageHeight,panelY,panelHeight}=layout;
  const boxX=margin,boxY=imageY,boxW=width-margin*2,boxH=imageHeight;
  if(image) {
    const motion=getKenBurnsTransform(duration>0?elapsed/duration:0,sceneIndex);
    const cover=getImageFitRect(image.width,image.height,boxW,boxH,"cover");
    const contain=getImageFitRect(image.width,image.height,boxW,boxH,"contain");
    const centerX=boxX+boxW/2+motion.offsetX*boxW;
    const centerY=boxY+boxH/2+motion.offsetY*boxH;
    ctx.save();
    ctx.beginPath();ctx.rect(boxX,boxY,boxW,boxH);ctx.clip();
    // Fill unused space with a softened, darkened version of the same image.
    ctx.filter="blur("+Math.max(10,Math.round(width*.018))+"px) brightness(.48)";
    ctx.drawImage(image,boxX+cover.x,boxY+cover.y,cover.width,cover.height);
    ctx.filter="none";
    const drawW=contain.width*motion.scale,drawH=contain.height*motion.scale;
    ctx.shadowColor="rgba(0,0,0,.32)";ctx.shadowBlur=Math.round(width*.012);
    ctx.drawImage(image,centerX-drawW/2,centerY-drawH/2,drawW,drawH);
    ctx.restore();
  } else {
    ctx.fillStyle="#1b3553";ctx.fillRect(boxX,boxY,boxW,boxH);
    ctx.fillStyle="#8fb8e2";ctx.font="bold "+Math.round(width*.035)+"px system-ui";ctx.textAlign="center";
    ctx.fillText("SAHNE "+(sceneIndex+1),width/2,imageY+imageHeight/2);
  }

  ctx.save();
  ctx.fillStyle="#17283d";ctx.fillRect(margin,panelY,width-margin*2,panelHeight);
  const left=margin*1.5,contentWidth=width-margin*3;
  const small=Math.max(15,Math.round(width*.016));
  const titleSize=Math.max(23,Math.round(width*.031));
  const bodySize=Math.max(17,Math.round(width*.019));
  const top=panelY+Math.max(28,Math.round(height*.052));
  ctx.textAlign="left";ctx.textBaseline="alphabetic";
  ctx.fillStyle="#9bc5ed";ctx.font="700 "+small+"px system-ui";
  ctx.fillText("MST EĞİTİM · "+(sceneIndex+1)+"/"+total,left,top);
  ctx.fillStyle="#ffffff";ctx.font="700 "+titleSize+"px system-ui";
  const titleLines=wrapText(ctx,scene.heading||"Eğitim",contentWidth);
  const titleLineHeight=Math.round(titleSize*1.18);
  let y=top+Math.round(titleSize*1.55);
  for(const line of titleLines.slice(0,2)){ctx.fillText(line,left,y);y+=titleLineHeight;}
  const subtitleStyle=normalizeSubtitleStyle({
    size:Number($("subtitleSize")?.value)||22,
    position:$("subtitlePosition")?.value||"bottom",
    color:$("subtitleColor")?.value||"#ffffff",
    background:$("subtitleBackground")?.value||"dark"
  });
  const subtitleSize=Math.round(width*(subtitleStyle.size/720)*0.95);
  ctx.font="600 "+subtitleSize+"px system-ui";
  ctx.fillStyle=subtitleStyle.color;
  const bodyLines=wrapText(ctx,subtitleText === null ? scene.narration : subtitleText,contentWidth).slice(0,2);
  const lineHeight=Math.round(subtitleSize*1.3);
  const subtitleBlockHeight=bodyLines.length*lineHeight;
  const subtitleTop=subtitleStyle.position==="top"
    ? panelY+Math.round(panelHeight*.18)
    : panelY+panelHeight-Math.round(height*.055)-subtitleBlockHeight;
  if(subtitleStyle.background==="dark" && bodyLines.length){
    ctx.fillStyle="rgba(3,10,20,.72)";
    ctx.fillRect(left-Math.round(width*.012),subtitleTop-lineHeight*.85,contentWidth+Math.round(width*.024),subtitleBlockHeight+lineHeight*.45);
  }
  ctx.fillStyle=subtitleStyle.color;
  bodyLines.forEach((line,i)=>ctx.fillText(line,left,subtitleTop+i*lineHeight));
  ctx.fillStyle="#8fb8e2";
  ctx.fillRect(margin,panelY+panelHeight-Math.max(5,Math.round(height*.006)),
    (width-margin*2)*Math.min(1,elapsed/Math.max(.1,duration)),Math.max(5,Math.round(height*.006)));
  ctx.restore();
}
async function decodeSceneImageWithPreviewFallback(card, file, sceneNumber) {
  try {
    return await decodeSceneImage(file);
  } catch (fileError) {
    // Mobile browsers can keep a successfully displayed preview while refusing
    // to decode the same File/Blob again during export. Reuse that decoded image.
    const preview = card.querySelector("[data-image-preview] img, .scene-image-preview img");
    if (preview) {
      try {
        if (!preview.complete || !preview.naturalWidth) {
          if (typeof preview.decode === "function") await preview.decode();
          else await new Promise((resolve, reject) => {
            preview.onload = resolve;
            preview.onerror = () => reject(new Error("Sahne önizlemesi yüklenemedi."));
          });
        }
        if (preview.naturalWidth && preview.naturalHeight) {
          console.warn("Sahne " + sceneNumber + ": dosya çözümlenemedi; ekrandaki önizleme kullanılıyor.", fileError);
          return preview;
        }
      } catch (previewError) {
        console.warn("Sahne " + sceneNumber + " önizlemesi de çözümlenemedi.", previewError);
      }
    }
    throw fileError;
  }
}

async function createVideo() {
  if(busy)return;
  const audioBlob=window.MSTTTS?.getAudioBlob?.();
  const cards=[...document.querySelectorAll("[data-scene-card]")];
  if(!audioBlob){setStatus("Önce 'Metni seslendir' düğmesiyle ses dosyasını oluşturun.",true);return;}
  if(!cards.length){setStatus("Önce sahne planını oluşturun.",true);return;}
  const mime=chooseMime();
  if(!mime || !HTMLCanvasElement.prototype.captureStream){setStatus("Bu tarayıcı video kaydını desteklemiyor. Chrome'un güncel sürümünü deneyin.",true);return;}
  busy=true;const button=$("renderVideo");button.disabled=true;
  const progress=$("videoProgress");progress.hidden=false;progress.value=0;
  const progressText=$("videoProgressText");if(progressText){progressText.hidden=false;progressText.textContent="Video hazırlanıyor…";}
  let audioContext, recorder, stream, backgroundSource;
  try {
    setStatus("Sahne görselleri arşivden ve yüklenen dosyalardan alınıyor…");
    const scenes=cards.map(card=>({
      sceneNumber: card.dataset.sceneCard,
      heading:card.querySelector("[data-scene-heading]")?.value || card.querySelector(".scene-render-title")?.textContent || "",
      narration:(card.querySelector("[data-scene-narration]")?.value || card.querySelector("[data-render-narration]")?.textContent || "").replace(/\\[\\[[a-z0-9_]+\\]\\]/gi,"").replace(/\\s+/g," ").trim(),
      transition:card.querySelector("[data-training-transition]")?.value || "fade",
      transitionDuration:normalizeTransitionDuration(card.querySelector("[data-training-transition-duration]")?.value),
      durationSeconds:Number(card.querySelector("[data-training-duration]")?.value) || 0
    }));
    const files=await (window.MSTSceneVisuals?.getFiles?.() || Promise.resolve(new Map()));
    const images=await Promise.all(scenes.map(async(scene,i)=>{
      // Prefer the live file input, then the scene-visuals bridge (including restored archive files).
      const file=await getSceneImageFile(cards[i], scene.sceneNumber || i + 1, files);
      if(!file)return null;
      try {
        return await decodeSceneImageWithPreviewFallback(cards[i], file, scene.sceneNumber);
      } catch (error) {
        console.warn("Sahne " + scene.sceneNumber + " görseli video için çözümlenemedi.", error);
        return null;
      }
    }));
    const imageCount = images.filter(Boolean).length;
    const missingScenes = scenes.filter((scene,i)=>!images[i]).map(scene=>scene.sceneNumber);
    const sceneImageReport = imageCount + "/" + scenes.length + " sahne görseli doğrulandı.";
    if (!images.every(Boolean)) {
      const missingList = missingScenes.join(", ");
      setStatus(sceneImageReport + " Görseli olmayan sahneler: " + missingList + ". Video kaydı başlatılmadı. Eksik sahnelere JPG, PNG veya WebP görsel ekleyin.", true);
      throw new Error("Görseli olmayan sahneler: " + missingList + ". Video kaydı başlatılmadı.");
    }
    setStatus("Sahne görselleri doğrulandı: " + sceneImageReport + " Video hazırlanıyor…");
    const cues=window.MSTTTS?.getCues?.()||[];
    const subtitlesEnabled=isSubtitleEnabled($("includeSubtitles")?.value);
    audioContext=new (window.AudioContext||window.webkitAudioContext)();
    await audioContext.resume();
    const audioData=await audioBlob.arrayBuffer();
    const decoded=await audioContext.decodeAudioData(audioData);
    const duration=decoded.duration;
    const ratio=$("ratio").value;
    let width=1280,height=720;
    if(ratio==="9:16"){width=720;height=1280;} else if(ratio==="1:1"){width=900;height=900;}
    if($("resolution").value==="1080p"){const scale=ratio==="9:16"?1.5:1.5;width=Math.round(width*scale);height=Math.round(height*scale);}
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext("2d",{alpha:false});
    const videoStream=canvas.captureStream(24);
    const audioDestination=audioContext.createMediaStreamDestination();
    const source=audioContext.createBufferSource();source.buffer=decoded;source.connect(audioDestination);
    const musicFile=$("backgroundMusicFile")?.files?.[0];
    if(musicFile) {
      const musicBytes=await musicFile.arrayBuffer();
      const musicBuffer=await audioContext.decodeAudioData(musicBytes);
      backgroundSource=audioContext.createBufferSource();
      backgroundSource.buffer=musicBuffer;
      backgroundSource.loop=true;
      const musicGain=audioContext.createGain();
      musicGain.gain.value=normalizeMusicVolume(Number($("backgroundMusicVolume")?.value)/100);
      backgroundSource.connect(musicGain);
      musicGain.connect(audioDestination);
    }
    stream=new MediaStream([...videoStream.getVideoTracks(),...audioDestination.stream.getAudioTracks()]);
    const chunks=[];
    recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:Math.min(5000000,width*height*3)});
    recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
    const stopped=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(new Error("Video kaydı sırasında hata oluştu."));});
    const timings=buildSceneTimings(scenes,cues,duration);
    const starts=timings.map(item=>item.start);
    const ends=timings.map(item=>item.end);
    setStatus("Video oluşturuluyor. Sayfayı kapatmayın; işlem telefonunuzda sürüyor…");
    recorder.start(1000);
    source.start();
    backgroundSource?.start();
    const startTime=performance.now();
    await new Promise((resolve,reject)=>{
      function frame(){
        const elapsed=Math.min(duration,(performance.now()-startTime)/1000);
        let index=0;
        for(let i=1;i<starts.length;i++){if(elapsed>=starts[i])index=i;else break;}
        const sceneStart=starts[index]||0, sceneEnd=Math.max(sceneStart+.1,ends[index]||duration);
        const sceneElapsed=elapsed-sceneStart;
        const sceneDuration=sceneEnd-sceneStart;
        const transitionType=scenes[index].transition||"fade";
        const transitionProgress=scenes[index].transition==="cut"?1:getTransitionProgress(elapsed,sceneStart,scenes[index].transitionDuration);
        const transition=getTransitionFrame(transitionType,transitionProgress);
        ctx.globalAlpha=1;
        ctx.fillStyle="#101c2c";ctx.fillRect(0,0,width,height);
        if(index>0 && transitionProgress<1) {
          const previousStart=starts[index-1]||0;
          const previousEnd=Math.max(previousStart+.1,ends[index-1]||sceneStart);
          drawScene(ctx,scenes[index-1],images[index-1],index-1,scenes.length,width,height,
            Math.min(previousEnd-previousStart,elapsed-previousStart),previousEnd-previousStart,(subtitlesEnabled ? (cues.length ? getActiveSubtitle(cues,elapsed,index-1) : null) : ""));
        }
        ctx.save();
        ctx.globalAlpha=transition.alpha;
        if(transition.offsetX) ctx.translate(transition.offsetX*width,0);
        if(transition.scale!==1) {
          ctx.translate(width/2,height/2);
          ctx.scale(transition.scale,transition.scale);
          ctx.translate(-width/2,-height/2);
        }
        drawScene(ctx,scenes[index],images[index],index,scenes.length,width,height,sceneElapsed,sceneDuration,(subtitlesEnabled ? (cues.length ? getActiveSubtitle(cues,elapsed,index) : null) : ""),false);
        ctx.restore();
        const percent=Math.min(100,Math.floor(elapsed/duration*100));
        progress.value=percent;
        if(progressText)progressText.textContent=`%${percent} · Sahne ${index + 1}/${scenes.length}`;
        if(elapsed>=duration){resolve();return;}
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    await new Promise(resolve=>setTimeout(resolve,250));
    recorder.stop();await stopped;
    const blob=new Blob(chunks,{type:recorder.mimeType||mime});
    if(!blob.size)throw new Error("Video dosyası boş oluştu.");
    window.dispatchEvent(new CustomEvent("mst:video-ready", { detail: {
      blob,
      title: $("title")?.value?.trim() || $("course")?.value?.trim() || "Eğitim videosu",
      source: "studio"
    }}));
    if(lastUrl)URL.revokeObjectURL(lastUrl);
    lastUrl=URL.createObjectURL(blob);
    const video=$("videoPreview");video.src=lastUrl;video.hidden=false;
    const link=$("downloadVideo");link.href=lastUrl;link.download="mst-egitim-video.webm";link.textContent="WebM videoyu indir";link.hidden=false;
    progress.value=100;
    if(progressText)progressText.textContent="Tamamlandı · %100 · "+scenes.length+" sahne işlendi.";
    setStatus("Video hazır. Biçim: "+(recorder.mimeType||mime)+" · Süre: "+Math.floor(duration/60)+" dk "+Math.round(duration%60)+" sn. MP4 değil, WebM çıktısıdır.");
  } catch(error) {
    console.error(error);if(progressText)progressText.textContent="İşlem tamamlanamadı. Ayrıntı için hata mesajını kontrol edin.";setStatus("Video oluşturulamadı: "+(error.message||error),true);
  } finally {
    stopRecorderSafely(recorder);
    try { backgroundSource?.stop(); } catch {}
    stream?.getTracks().forEach(track=>track.stop());
    await audioContext?.close().catch(()=>{});
    busy=false;button.disabled=false;
  }
}
function updateSubtitleOutputChoice(){
  const enabled=isSubtitleEnabled($("includeSubtitles")?.value);
  const controls=$("subtitleStyleControls");
  if(controls)controls.hidden=!enabled;
}
$("includeSubtitles")?.addEventListener("change",updateSubtitleOutputChoice);
updateSubtitleOutputChoice();
function updateSubtitleStylePreview(){
  const preview=$("subtitleStylePreview");
  if(!preview)return;
  const style=normalizeSubtitleStyle({
    size:Number($("subtitleSize")?.value)||22,
    position:$("subtitlePosition")?.value||"bottom",
    color:$("subtitleColor")?.value||"#ffffff",
    background:$("subtitleBackground")?.value||"dark"
  });
  preview.style.fontSize=style.size+"px";
  preview.style.color=style.color;
  preview.style.background=style.background==="dark"?"rgba(3,10,20,.78)":"transparent";
  preview.style.justifyContent=style.position==="top"?"flex-start":"flex-end";
  preview.dataset.position=style.position;
}
["subtitleSize","subtitlePosition","subtitleColor","subtitleBackground"].forEach(id=>$(id)?.addEventListener("change",updateSubtitleStylePreview));
updateSubtitleStylePreview();
function updateBackgroundMusicVolumeLabel(){
  const value=Number($("backgroundMusicVolume")?.value)||0;
  const output=$("backgroundMusicVolumeValue");
  if(output) output.textContent=value+"%";
}
$("backgroundMusicVolume")?.addEventListener("input",updateBackgroundMusicVolumeLabel);
updateBackgroundMusicVolumeLabel();
$("renderVideo").addEventListener("click",createVideo);
window.addEventListener("mst:audio-cleared",updateAvailability);
window.addEventListener("mst:audio-ready",updateAvailability);
function updateAvailability(){
  $("renderVideo").disabled=!(window.MSTTTS?.getAudioBlob?.() && document.querySelector("[data-scene-card]"));
}
document.addEventListener("click",e=>{if(e.target?.id==="prepare"||e.target?.id==="generateAudio")setTimeout(updateAvailability,500);});
const observer=new MutationObserver(updateAvailability);
observer.observe($("preview"),{childList:true,subtree:true});
setInterval(updateAvailability,1200);
