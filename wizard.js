(() => {
  "use strict";
  const panels=[...document.querySelectorAll("[data-wizard-panel]")];
  const nav=[...document.querySelectorAll("[data-go-step]")];
  const checks=[...document.querySelectorAll("[data-check]")];
  let current=1, unlocked=1;
  const titles=["Ders bilgileri","Seslendirme","Sahne görselleri","Altyazı","Video üretimi"];
  const $=id=>document.getElementById(id);
  function hasScenes(){return !!document.querySelector("[data-scene-card]");}
  function hasAudio(){return !!window.MSTTTS?.getAudioBlob?.();}
  function show(step){
    step=Number(step);if(step<1||step>5||step>unlocked)return;
    current=step;
    panels.forEach(p=>p.classList.toggle("active",Number(p.dataset.wizardPanel)===step));
    nav.forEach(n=>{
      const nstep=Number(n.dataset.goStep);
      n.classList.toggle("active",nstep===step);
      n.classList.toggle("done",nstep<unlocked);
      n.setAttribute("aria-current",nstep===step?"step":"false");
    });
    $("wizardProgress").style.width=(step*20)+"%";
    $("wizardProgressText").textContent=step+" / 5 · "+titles[step-1];
    window.scrollTo({top:0,behavior:"smooth"});
    updateChecks();
  }
  function updateChecks(){
    const completed=[
      hasScenes(),
      hasAudio(),
      hasScenes(),
      hasAudio(),
      !!$("videoPreview")?.src && !$("videoPreview").hidden
    ];
    checks.forEach((c,i)=>{
      const done=completed[i];c.classList.toggle("done",done);
      c.querySelector("em").textContent=done?"Tamamlandı":i===2?"İsteğe bağlı":"Bekliyor";
    });
    $("sceneCount").textContent=hasScenes()?document.querySelectorAll("[data-scene-card]").length+" sahne hazır":"Henüz sahne yok";
    $("subtitleStatus").textContent=hasAudio()?"Seslendirme hazır. Gerçek zaman kodlu altyazınızı indirebilirsiniz.":"Önce 2. adımda seslendirme oluşturun.";
    $("downloadRealSrtStage").disabled=!hasAudio();
    $("exportTitle").textContent=$("title").value.trim()||"Ders videosu";
    $("exportMeta").textContent=(document.querySelectorAll("[data-scene-card]").length||0)+" sahne · "+(hasAudio()?"Ses hazır":"Ses bekleniyor")+" · "+$("ratio").value+" · "+$("resolution").value;
    const render=$("renderVideo");
    if(render)render.disabled=!(hasScenes()&&hasAudio());
  }
  function advance(step){
    if(step===2&&!hasScenes()){alert("Önce 1. adımda sahne planını oluşturun.");show(1);return;}
    if(step===3&&!hasAudio()){alert("Önce 2. adımda seslendirmeyi tamamlayın.");show(2);return;}
    if(step===4&&!hasScenes()){alert("Önce sahne planını oluşturun.");show(1);return;}
    if(step===5&&!hasAudio()){alert("Video üretmeden önce seslendirmeyi tamamlayın.");show(2);return;}
    unlocked=Math.max(unlocked,step);show(step);
  }
  nav.forEach(n=>n.addEventListener("click",()=>show(n.dataset.goStep)));
  document.querySelectorAll("[data-next-step]").forEach(b=>b.addEventListener("click",()=>advance(b.dataset.nextStep)));
  document.querySelectorAll("[data-prev-step]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.prevStep)));
  $("prepare").addEventListener("click",()=>setTimeout(()=>{
    if(hasScenes()){unlocked=Math.max(unlocked,2);updateChecks();}
  },150));
  $("generateAudio").addEventListener("click",()=>{
    const timer=setInterval(()=>{
      if(hasAudio()){clearInterval(timer);unlocked=Math.max(unlocked,4);updateChecks();}
      if(!$("generateAudio").disabled && $("ttsStatus").textContent.includes("başarısız"))clearInterval(timer);
    },400);
  });
  $("downloadRealSrtStage").addEventListener("click",()=>$("downloadRealSrt").click());
  const observer=new MutationObserver(()=>{updateChecks();if(hasScenes())unlocked=Math.max(unlocked,2);});
  observer.observe($("preview"),{childList:true,subtree:true});
  $("videoPreview").addEventListener("loadedmetadata",updateChecks);
  $("videoPreview").addEventListener("error",updateChecks);
  document.addEventListener("click",e=>{if(e.target?.id==="renderVideo")setTimeout(updateChecks,500);});
  setInterval(updateChecks,1500);
  show(1);
})();