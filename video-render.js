import { buildSceneTimings } from "./audio-timeline.mjs";
import { getKenBurnsTransform, getTransitionProgress } from "./scene-motion.mjs";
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
  const inputFile = card.querySelector("[data-scene-image]")?.files?.[0];
  if (inputFile) return inputFile;

  const bridgeFile = files?.get?.(String(sceneNumber)) || files?.get?.(String(card.dataset.sceneCard));
  if (bridgeFile) return bridgeFile;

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
      console.warn("Sahne " + sceneNumber + " önizlemesinden dosya alınamadı.", error);
    }
  }
  return null;
}

function drawScene(ctx,scene,image,sceneIndex,total,width,height,elapsed,duration) {
  ctx.fillStyle="#101c2c";ctx.fillRect(0,0,width,height);
  const margin=Math.round(width*.055);
  const imageY=Math.round(height*.14), imageH=Math.round(height*.53);
  if(image) {
    const boxX=margin, boxY=imageY, boxW=width-margin*2, boxH=imageH;
    const ratio=image.width/image.height, boxRatio=boxW/boxH;
    const baseW=ratio>boxRatio?boxW:boxH*ratio;
    const baseH=ratio>boxRatio?boxW/ratio:boxH;
    const motion=getKenBurnsTransform(duration>0?elapsed/duration:0,sceneIndex);
    const drawW=baseW*motion.scale, drawH=baseH*motion.scale;
    const centerX=boxX+boxW/2+motion.offsetX*boxW;
    const centerY=boxY+boxH/2+motion.offsetY*boxH;
    ctx.save();
    ctx.beginPath();ctx.rect(boxX,boxY,boxW,boxH);ctx.clip();
    ctx.drawImage(image,centerX-drawW/2,centerY-drawH/2,drawW,drawH);
    ctx.restore();
  } else {
    ctx.fillStyle="#1b3553";ctx.fillRect(margin,imageY,width-margin*2,imageH);
    ctx.fillStyle="#8fb8e2";ctx.font="bold "+Math.round(width*.035)+"px system-ui";ctx.textAlign="center";
    ctx.fillText("SAHNE "+(sceneIndex+1),width/2,imageY+imageH/2);
  }
  const panelY=imageY+imageH+Math.round(height*.035);
  ctx.fillStyle="#17283d";ctx.fillRect(margin,panelY,width-margin*2,height-panelY-margin);
  ctx.textAlign="left";ctx.fillStyle="#8fb8e2";ctx.font="bold "+Math.round(width*.018)+"px system-ui";
  ctx.fillText("MST EĞİTİM · "+(sceneIndex+1)+"/"+total,margin*1.5,panelY+Math.round(height*.055));
  ctx.fillStyle="#ffffff";ctx.font="bold "+Math.round(width*.033)+"px system-ui";
  const titleLines=wrapText(ctx,scene.heading||"Eğitim",width-margin*3);
  let ty=panelY+Math.round(height*.12); for(const line of titleLines.slice(0,2)){ctx.fillText(line,margin*1.5,ty);ty+=Math.round(height*.045);}
  ctx.fillStyle="#d5dfeb";ctx.font=Math.round(width*.021)+"px system-ui";
  const lines=wrapText(ctx,scene.narration,width-margin*3);
  const maxLines=Math.max(2,Math.floor((height-panelY-margin-(ty-panelY)-Math.round(height*.04))/Math.round(height*.032)));
  let y=ty+Math.round(height*.025);
  for(const line of lines.slice(0,maxLines)){ctx.fillText(line,margin*1.5,y);y+=Math.round(height*.032);}
  ctx.fillStyle="#8fb8e2";ctx.fillRect(margin,height-margin*.55,(width-margin*2)*Math.min(1,elapsed/duration),Math.max(4,Math.round(height*.006)));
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
  let audioContext, recorder, stream;
  try {
    setStatus("Sahne görselleri arşivden ve yüklenen dosyalardan alınıyor…");
    const scenes=cards.map(card=>({
      sceneNumber: card.dataset.sceneCard,
      heading:card.querySelector("[data-scene-heading]")?.value || card.querySelector(".scene-render-title")?.textContent || "",
      narration:(card.querySelector("[data-scene-narration]")?.value || card.querySelector("[data-render-narration]")?.textContent || "").replace(/\\[\\[[a-z0-9_]+\\]\\]/gi,"").replace(/\\s+/g," ").trim(),
      transition:card.querySelector("[data-training-transition]")?.value || "fade",
      durationSeconds:Number(card.querySelector("[data-training-duration]")?.value) || 0
    }));
    const files=await (window.MSTSceneVisuals?.getFiles?.() || Promise.resolve(new Map()));
    const images=await Promise.all(scenes.map(async(scene,i)=>{
      // Prefer the live file input, then the scene-visuals bridge (including restored archive files).
      const file=await getSceneImageFile(cards[i], scene.sceneNumber || i + 1, files);
      if(!file)return null;
      try {
        return await decodeSceneImage(file);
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
    const startTime=performance.now();
    await new Promise((resolve,reject)=>{
      function frame(){
        const elapsed=Math.min(duration,(performance.now()-startTime)/1000);
        let index=0;
        for(let i=1;i<starts.length;i++){if(elapsed>=starts[i])index=i;else break;}
        const sceneStart=starts[index]||0, sceneEnd=Math.max(sceneStart+.1,ends[index]||duration);
        const sceneElapsed=elapsed-sceneStart;
        const sceneDuration=sceneEnd-sceneStart;
        const fade=scenes[index].transition==="cut"?1:getTransitionProgress(elapsed,sceneStart,0.45);
        ctx.globalAlpha=1;
        ctx.fillStyle="#101c2c";ctx.fillRect(0,0,width,height);
        if(index>0 && fade<1) {
          const previousStart=starts[index-1]||0;
          const previousEnd=Math.max(previousStart+.1,ends[index-1]||sceneStart);
          drawScene(ctx,scenes[index-1],images[index-1],index-1,scenes.length,width,height,
            Math.min(previousEnd-previousStart,elapsed-previousStart),previousEnd-previousStart);
        }
        ctx.globalAlpha=fade;
        drawScene(ctx,scenes[index],images[index],index,scenes.length,width,height,sceneElapsed,sceneDuration);
        ctx.globalAlpha=1;
        progress.value=Math.round(elapsed/duration*100);
        if(elapsed>=duration){resolve();return;}
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    await new Promise(resolve=>setTimeout(resolve,250));
    recorder.stop();await stopped;
    const blob=new Blob(chunks,{type:recorder.mimeType||mime});
    if(!blob.size)throw new Error("Video dosyası boş oluştu.");
    if(lastUrl)URL.revokeObjectURL(lastUrl);
    lastUrl=URL.createObjectURL(blob);
    const video=$("videoPreview");video.src=lastUrl;video.hidden=false;
    const link=$("downloadVideo");link.href=lastUrl;link.download="mst-egitim-video.webm";link.textContent="WebM videoyu indir";link.hidden=false;
    progress.value=100;
    setStatus("Video hazır. Biçim: "+(recorder.mimeType||mime)+" · Süre: "+Math.floor(duration/60)+" dk "+Math.round(duration%60)+" sn. MP4 değil, WebM çıktısıdır.");
  } catch(error) {
    console.error(error);setStatus("Video oluşturulamadı: "+(error.message||error),true);
  } finally {
    stream?.getTracks().forEach(track=>track.stop());
    await audioContext?.close().catch(()=>{});
    busy=false;button.disabled=false;
  }
}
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
