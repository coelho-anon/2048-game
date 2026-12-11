/* Impact cutscenes — short, one-shot milestone sequences. */
(() => {
  "use strict";
  const overlay = document.getElementById("impactCutscene");
  const canvas = document.getElementById("impactCutsceneCanvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  const skullRoot = document.getElementById("impactCutsceneSkull");
  const title = document.getElementById("impactCutsceneTitle");
  let skullInstance = null;
  const subtitle = document.getElementById("impactCutsceneSubtitle");
  let raf = 0, started = 0, finish = null, active = false, scene = "skull";
  const duration = 5100;
  const clamp = (v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const ease = t => { t=clamp(t); return t*t*(3-2*t); };
  function resize(){
    const dpr=Math.min(window.devicePixelRatio||1,1.5);
    canvas.width=Math.round(innerWidth*dpr); canvas.height=Math.round(innerHeight*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function skull(t){
    const w=innerWidth,h=innerHeight,cx=w/2,cy=h*.45;
    const scale=Math.min(w/740,h/470,1.15);
    ctx.save(); ctx.translate(cx,cy); ctx.scale(scale,scale);
    const flicker=.82+Math.sin(t*19)*.08+Math.sin(t*43)*.035;
    ctx.font='bold 12px "DM Mono",monospace'; ctx.textAlign="center"; ctx.textBaseline="middle";
    const lines=[
      "                 .-=+*##########*+=-.",
      "             .-+######################+-.",
      "           .=############################=.",
      "         .+################################+.",
      "        =##########*+=-.    .-=+*##########=",
      "       +#########=                  =#########+",
      "      *#########    .-=========-.    #########*",
      "      #########   /  .--.  .--.  \\   #########",
      "      #########  |  /@@\\  /@@\\  |  #########",
      "      *########  |  \\__/  \\__/  |  ########*",
      "       +########  \\     __     /  ########+",
      "        =######### '-.  \\__/  .-' #########=",
      "         .+##########*-.____.-*##########+.",
      "           =############################=",
      "            +##########  ##########+",
      "             *#########  #########*",
      "              =########  ########=",
      "               +#######  #######+",
      "                *######  ######*",
      "                 =#####  #####=",
      "                  +####  ####+",
      "                   *###  ###*",
      "                    =##  ##=",
      "                     +#  #+"
    ];
    const jaw=Math.sin(t*17)>0?1:0;
    ctx.shadowColor="#37f6ff"; ctx.shadowBlur=16*flicker; ctx.fillStyle="#8afaff";
    lines.forEach((line,i)=>{
      let y=(i-11.5)*17;
      if(jaw && i>=16)y+=Math.min(7,(i-15)*1.6);
      const jitter=(i%4===0?Math.sin(t*31+i)*1.6:0);
      ctx.globalAlpha=.72+Math.sin(t*7+i*.8)*.18;
      ctx.fillText(line,cx*0+jitter,y);
    });
    ctx.shadowColor="#ff39d8";ctx.shadowBlur=18;
    ctx.fillStyle="#ff8bea";ctx.globalAlpha=.95;
    ctx.fillText("<<  HA  HA  HA  HA  >>",0,245+Math.sin(t*14)*3);
    ctx.restore();
    // Short digital rain, limited to 22 columns.
    ctx.save(); ctx.font='12px "DM Mono",monospace'; ctx.fillStyle="#28eaff";
    for(let i=0;i<22;i++){
      const x=(i*83+Math.sin(i*7)*19)%w, y=((t*95+i*67)%(h+120))-60;
      ctx.globalAlpha=.12+(i%4)*.035; ctx.fillText("01アイ<>#",x,y);
    }
    ctx.restore();
  }
  function jacob(t){
    const w=innerWidth,h=innerHeight,cx=w/2,base=h*.78;
    const scale=Math.min(w/850,h/560,1.1);
    ctx.save();ctx.translate(cx,base);ctx.scale(scale,scale);
    // A shaft of warm light and a staircase receding into the sky.
    const glow=ctx.createRadialGradient(0,-270,8,0,-270,360);
    glow.addColorStop(0,"rgba(255,232,163,.34)");glow.addColorStop(1,"rgba(255,190,90,0)");
    ctx.fillStyle=glow;ctx.fillRect(-420,-700,840,720);
    ctx.shadowColor="#ffe4a0";ctx.shadowBlur=20;
    for(let i=0;i<17;i++){
      const p=i/16, y=-35-p*430, half=180*(1-p*.83), z=p;
      ctx.globalAlpha=.25+.7*(1-z);
      ctx.fillStyle=i%2?"#ffe6a5":"#fff8d6";
      ctx.beginPath();ctx.moveTo(-half,y);ctx.lineTo(half,y);ctx.lineTo(half-14,y-12);ctx.lineTo(-half+14,y-12);ctx.closePath();ctx.fill();
    }
    ctx.shadowBlur=0;ctx.globalAlpha=1;
    // Distant angelic silhouettes as restrained points of light.
    for(let i=0;i<7;i++){
      const y=-120-i*48, x=Math.sin(i*2.1)*105;
      ctx.fillStyle="#fff3cf";ctx.shadowColor="#fff0bb";ctx.shadowBlur=15;
      ctx.beginPath();ctx.arc(x,y,4+(i%3),0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(x-10,y+8);ctx.lineTo(x-30,y-5);ctx.lineTo(x-12,y+22);ctx.moveTo(x+10,y+8);ctx.lineTo(x+30,y-5);ctx.lineTo(x+12,y+22);ctx.strokeStyle="#ffe7b0";ctx.lineWidth=2;ctx.stroke();ctx.globalAlpha=1;
    }
    // Jacob resting in the foreground.
    ctx.shadowBlur=0;ctx.fillStyle="#b9a17c";ctx.globalAlpha=.9;
    ctx.beginPath();ctx.ellipse(0,5,95,23,-.04,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#e6d4ad";ctx.beginPath();ctx.arc(-65,-9,17,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#e6d4ad";ctx.lineWidth=13;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(-48,0);ctx.lineTo(12,10);ctx.lineTo(65,0);ctx.stroke();
    ctx.restore();
    ctx.fillStyle="#ffe9b6";ctx.shadowColor="#ffc75e";ctx.shadowBlur=24;
    ctx.font='700 15px "DM Mono",monospace';ctx.textAlign="center";
    ctx.fillText("A ESCADA DE JACÓ",w/2,h*.13);
    ctx.shadowBlur=0;
  }
  function draw(now){
    if(!active)return;
    const elapsed=now-started, t=elapsed/1000, progress=elapsed/duration;
    ctx.clearRect(0,0,innerWidth,innerHeight);
    const fadeIn=ease(progress/.12),fadeOut=1-ease((progress-.78)/.22);
    overlay.style.setProperty("--scene-opacity",String(fadeIn*fadeOut));
    overlay.style.opacity=String(fadeIn*fadeOut);
    if(scene==="jacob")jacob(t);
    if(progress>=1){finishScene();return;}
    raf=requestAnimationFrame(draw);
  }
  function finishScene(){
    if(!active)return;active=false;cancelAnimationFrame(raf);
    if(skullInstance){skullInstance.destroy();skullInstance=null;}
    skullRoot.replaceChildren();
    overlay.classList.remove("is-active");overlay.setAttribute("aria-hidden","true");
    const done=finish;finish=null;
    window.setTimeout(()=>{overlay.hidden=true;if(done)done();},430);
  }
  function play(kind,onComplete){
    if(active) return false;
    scene=kind;finish=onComplete||null;active=true;started=performance.now();
    title.textContent=kind==="skull"?"A AMEAÇA RI":"A VISÃO SE REVELA";
    subtitle.textContent=kind==="skull"?"64 · IMPACT CRITICAL":"128 · ESCADA DE JACÓ";
    overlay.hidden=false;overlay.setAttribute("aria-hidden","false");
    overlay.style.opacity="";
    overlay.classList.remove("is-active");void overlay.offsetWidth;overlay.classList.add("is-active");
    resize();
    if(kind==="skull"){
      canvas.style.display="none";skullRoot.style.display="block";
      skullInstance=window.SkullLaugh.mount(skullRoot,{duration:5000,loop:false,glow:true,rain:true,fps:30,onComplete:finishScene});
    }else{
      canvas.style.display="block";skullRoot.style.display="none";
      raf=requestAnimationFrame(draw);
    }
    return true;
  }
  window.addEventListener("resize",()=>{if(active)resize();},{passive:true});
  window.ImpactCutscenes={play,stop(){if(active)finishScene();}};
})();