import { RATE } from "./tts-engine.js";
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
function drawCover(ctx,img,x,y,w,h) {
  const scale=Math.max(w/img.width,h/img.height), sw=w/scale, sh=h/scale;
  const sx=(img.width-sw)/2, sy=(img.height-sh)/2;
  ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);
}
function drawScene(ctx,scene,image,sceneIndex,total,width,height,elapsed,duration) {
  ctx.fillStyle="#101c2c";ctx.fillRect(0,0,width,height);
  const margin=Math.round(width*.055), top=Math.round(height*.07);
  const imageY=Math.round(height*.14), imageH=Math.round(height*.53);
  if(image) {
    const ratio=image.width/image.height, boxRatio=width/(imageH);
    if(ratio>boxRatio) { const w=width-margin*2; const h=w/ratio; ctx.drawImage(image,margin,imageY+(imageH-h)/2,w,h); }
    else { const h=imageH; const w=h*ratio; ctx.drawImage(image,(width-w)/2,imageY,w,h); }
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
    setStatus("Görseller hazırlanıyor…");
    const scenes=cards.map(card=>({
      heading:card.querySelector("strong")?.textContent||"",
      narration:card.querySelector("p")?.textContent||""
    }));
    const files=window.MSTSceneVisuals?.getFiles?.()||new Map();
    const images=await Promise.all(scenes.map(async(_,i)=>{
      const file=files.get(String(i+1));
      if(!file)return null;
      try{return await createImageBitmap(file);}catch{return null;}
    }));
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
    const starts=scenes.map((_,i)=>{
      if(cues[i])return Math.max(0,cues[i].start);
      return duration*scenes.slice(0,i).reduce((sum,s)=>sum+Math.max(1,s.narration.length),0)/Math.max(1,scenes.reduce((sum,s)=>sum+Math.max(1,s.narration.length),0));
    });
    const ends=scenes.map((_,i)=>cues[i]?.end??(starts[i+1]??duration));
    setStatus("Video oluşturuluyor. Sayfayı kapatmayın; işlem telefonunuzda sürüyor…");
    recorder.start(1000);
    source.start();
    const startTime=performance.now();
    await new Promise((resolve,reject)=>{
      function frame(){
        const elapsed=Math.min(duration,(performance.now()-startTime)/1000);
        let index=starts.findIndex((start,i)=>elapsed>=start && elapsed<(ends[i]||duration));
        if(index<0)index=scenes.length-1;
        const sceneStart=starts[index]||0, sceneEnd=Math.max(sceneStart+.1,ends[index]||duration);
        drawScene(ctx,scenes[index],images[index],index,scenes.length,width,height,elapsed-sceneStart,sceneEnd-sceneStart);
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
function updateAvailability(){
  $("renderVideo").disabled=!(window.MSTTTS?.getAudioBlob?.() && document.querySelector("[data-scene-card]"));
}
document.addEventListener("click",e=>{if(e.target?.id==="prepare"||e.target?.id==="generateAudio")setTimeout(updateAvailability,500);});
const observer=new MutationObserver(updateAvailability);
observer.observe($("preview"),{childList:true,subtree:true});
setInterval(updateAvailability,1200);
