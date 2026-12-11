/* Impact cutscenes — short, one-shot milestone sequences. */
(() => {
  "use strict";
  const overlay = document.getElementById("impactCutscene");
  const canvas = document.getElementById("impactCutsceneCanvas");
  const skullRoot = document.getElementById("impactCutsceneSkull");
  const jacobFrame = document.getElementById("impactCutsceneJacob");
  const title = document.getElementById("impactCutsceneTitle");
  const subtitle = document.getElementById("impactCutsceneSubtitle");
  let skullInstance = null, finish = null, active = false, scene = "skull", finishTimer = 0;
  function finishScene(){
    if(!active)return;
    active=false;
    window.clearTimeout(finishTimer);
    if(skullInstance){skullInstance.destroy();skullInstance=null;}
    skullRoot.replaceChildren();
    jacobFrame.removeAttribute("src");
    jacobFrame.hidden=true;
    overlay.classList.remove("is-active");
    overlay.setAttribute("aria-hidden","true");
    const done=finish;finish=null;
    window.setTimeout(()=>{overlay.hidden=true;if(done)done();},430);
  }
  function play(kind,onComplete){
    if(active) return false;
    scene=kind;finish=onComplete||null;active=true;
    title.textContent=kind==="skull"?"A AMEAÇA RI":"A VISÃO SE REVELA";
    subtitle.textContent=kind==="skull"?"64 · IMPACT CRITICAL":"128 · ESCADA DE JACÓ";
    canvas.style.display="none";
    overlay.hidden=false;overlay.setAttribute("aria-hidden","false");
    overlay.style.opacity="";
    overlay.classList.remove("is-active");void overlay.offsetWidth;overlay.classList.add("is-active");
    if(kind==="skull"){
      jacobFrame.hidden=true;jacobFrame.removeAttribute("src");
      skullRoot.style.display="block";
      skullInstance=window.SkullLaugh.mount(skullRoot,{duration:5000,loop:false,glow:true,rain:true,fps:30,onComplete:finishScene});
    }else{
      skullRoot.style.display="none";
      jacobFrame.hidden=false;
      jacobFrame.src="./jacob-cutscene.html";
      // A animação original conclui a sequência e o glitch aos ~20,4 s.
      jacobFrame.onload=()=>{if(active)finishTimer=window.setTimeout(finishScene,21000);};
    }
    return true;
  }
    window.ImpactCutscenes={play,stop(){if(active)finishScene();}};
})();