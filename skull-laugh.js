window.SkullLaugh=(()=>{
"use strict";
const C=84,R=54,Y0=25,N=C*R;
const FONT="ui-monospace,'Cascadia Mono','SF Mono',Menlo,Consolas,'Courier New',monospace";
const RAMP=" .:-=+*#%@";
const GLY="ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾅﾆﾇﾈﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜ01234567890:=*+-<>";
const PCH="01+*.:#<>/\\|-_";
const HAT=["HA","HA!","HAHA","ﾊﾊﾊ","HA?!","KEKE","HA-HA"];
const PCOL=["rgb(0,255,240)","rgb(255,43,214)","rgb(0,255,65)","rgb(225,255,252)"];
const RT=["rgba(0,255,65,.5)","rgba(0,255,65,.38)","rgba(0,255,65,.28)","rgba(0,255,65,.18)","rgba(0,255,65,.1)","rgba(0,255,65,.05)"];
const RH="rgba(190,255,200,.8)";
const rnd=Math.random,PI2=Math.PI*2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const lerp=(a,b,t)=>a+(b-a)*t;
function hash(i,j){let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295}
function segD(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay;let t=((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy);t=clamp(t,0,1);const qx=ax+dx*t-px,qy=ay+dy*t-py;return Math.sqrt(qx*qx+qy*qy)}
const PAL=[];const add=(r,g,b)=>{PAL.push("rgb("+(r|0)+","+(g|0)+","+(b|0)+")")};
const BONE=0;{const S=[[0,24,40],[0,90,120],[0,200,210],[0,255,240],[205,255,252]];
for(let q=0;q<12;q++){const t=q/11*4,k=Math.min(3,t|0),f=t-k;add(lerp(S[k][0],S[k+1][0],f),lerp(S[k][1],S[k+1][1],f),lerp(S[k][2],S[k+1][2],f))}}
const RIM=PAL.length;for(let q=0;q<8;q++){const f=q/7;add(lerp(0,255,f),lerp(240,43,f),lerp(255,214,f))}
const GRN=PAL.length;for(let q=0;q<6;q++){const f=q/5;add(lerp(0,170,f*f*f),lerp(70,255,f),lerp(20,190,f*f*f))}
const PUP=PAL.length;add(255,43,214);add(255,120,230);add(255,240,255);add(0,255,240);
function mount(root,opts){
const O=Object.assign({duration:5000,loop:true,glow:true,rain:true,fps:30},opts||{});
const reduced=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
const cv=document.createElement("canvas");root.appendChild(cv);const ctx=cv.getContext("2d");
const GLOW="drop-shadow(0 0 7px rgba(0,255,240,.55))";
if(O.glow)cv.style.filter=GLOW;
let W=1,H=1,cw=4,ch=8,gx=0,gy=0,rs=12,rain=[],raf=0,last=0,ck=0,avg=0,slow=0,lite=false,running=false,prevTn=0,lastN=0,nextG=.8,pAcc=0,pI=0,completed=false;
const cX=new Float32Array(C),cY=new Float32Array(R);
const tp=new Uint8Array(N),br=new Float32Array(N),col=new Int16Array(N),chs=new Array(N).fill(" "),nz=new Float32Array(N);
for(let id=0;id<N;id++)nz[id]=hash(id%C,(id/C)|0);
const bk=new Uint16Array(PAL.length*N),cnt=new Uint16Array(PAL.length),rowOff=new Float32Array(R);
const gl={t:0,i:0,rr:0,bands:[],ty:0},FR=[],HAS=[];
const NPT=140,PX=new Float32Array(NPT),PY=new Float32Array(NPT),PVX=new Float32Array(NPT),PVY=new Float32Array(NPT),PL=new Float32Array(NPT),PM=new Float32Array(NPT),PC=new Uint8Array(NPT),PG=new Uint8Array(NPT);
function resize(){
  const r=root.getBoundingClientRect();W=Math.max(1,r.width);H=Math.max(1,r.height);
  const dpr=Math.min(window.devicePixelRatio||1,2);
  cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  cw=Math.min(W*.97/C,H*.97/(R*2));ch=cw*2;gx=(W-C*cw)/2;gy=(H-R*ch)/2;
  for(let i=0;i<C;i++)cX[i]=gx+(i+.5)*cw;for(let j=0;j<R;j++)cY[j]=gy+(j+.5)*ch;
  rs=Math.max(11,Math.round(cw*2.4));
  rain=Array.from({length:Math.ceil(W/rs)},()=>({y:rnd()*H/rs,v:6+rnd()*16,l:7+(rnd()*14|0)}));
}
function rollBands(){gl.bands.length=0;for(let k=0,n=3+(rnd()*5|0);k<n;k++)gl.bands.push({j:rnd()*R|0,h:1+(rnd()*5|0),o:(rnd()-.5)*2*(3+rnd()*12)*cw});gl.rr=.04+rnd()*.05;gl.ty=gy+rnd()*R*ch}
function startGlitch(i,d){
  gl.t=d;gl.i=i;rollBands();
  for(let k=0,n=4+(rnd()*5|0);k<n;k++)FR.push({x:rnd()*W,y:gy+rnd()*R*ch,w:(20+rnd()*120)*clamp(W/700,.5,2),h:2+rnd()*6,l:.06+rnd()*.16,c:rnd()<.5?0:1});
  if(FR.length>24)FR.splice(0,FR.length-24);
}
function emit(x,y,vx,vy,l,c){const k=pI;pI=(pI+1)%NPT;PX[k]=x;PY[k]=y;PVX[k]=vx;PVY[k]=vy;PL[k]=PM[k]=l;PC[k]=c;PG[k]=rnd()*PCH.length|0}
function burst(mx,my){for(let k=0;k<14;k++){const a=-1.57+(rnd()-.5)*3.2,s=ch*(4+rnd()*9);emit(mx+(rnd()-.5)*ch*8,my,Math.cos(a)*s,Math.sin(a)*s,.5+rnd()*.8,rnd()*4|0)}}
function spawnHA(mx,my){const d=rnd()<.5?-1:1;HAS.push({x:mx+d*ch*(4+rnd()*4),y:my,vx:d*ch*(3+rnd()*4),vy:-ch*(2+rnd()*3),l:1,t:HAT[rnd()*HAT.length|0],s:rnd(),c:rnd()<.5?0:1});if(HAS.length>10)HAS.shift()}
function drawGrid(ox,oy,over){
  if(over)ctx.fillStyle=over;
  for(let c=0;c<PAL.length;c++){const n=cnt[c];if(!n)continue;if(!over)ctx.fillStyle=PAL[c];const b=c*N;
    for(let k=0;k<n;k++){const id=bk[b+k],j=(id/C)|0;ctx.fillText(chs[id],cX[id-j*C]+rowOff[j]+ox,cY[j]+oy)}}
}
function drawRain(dt,g){
  const spd=1+g*1.5,rows=H/rs+1,tk=(ck*9)|0;ctx.font=rs+"px "+FONT;
  for(let k=0;k<rain.length;k++){const rc=rain[k];rc.y+=rc.v*dt*spd;
    if(rc.y-rc.l>rows){rc.y=-rnd()*8;rc.v=6+rnd()*16;rc.l=7+(rnd()*14|0)}
    const x=k*rs+rs/2,hd=rc.y|0;
    for(let q=0;q<rc.l;q++){const r=hd-q;if(r<0)continue;ctx.fillStyle=q?RT[Math.min(5,q/rc.l*6|0)]:RH;ctx.fillText(GLY[hash(k,r+tk)*GLY.length|0],x,r*rs+rs/2)}}
}
function render(dt){
  const dur=O.duration/1000,T=O.loop?ck%dur:Math.min(ck,dur),Tn=T/dur*5;
  if(Tn<prevTn)lastN=-99;
  const L=sm(.5,1.1,Tn)*(1-sm(4,4.7,Tn));
  const ph=PI2*4.2*(Tn-.5);
  const c=L>0?Math.pow(.5-.5*Math.cos(ph),.75):0;
  const inhale=.9*sm(.1,.5,Tn)*(1-L)*(1-sm(4.7,5,Tn));
  const o=L*(1.2+5.8*c)+inhale;
  const sk=reduced?0:L;
  const dx=sk*Math.sin(ck*81)*.35,dy=-(o*.16)-inhale*.8+sk*Math.sin(ck*61)*.2;
  const shear=(reduced?0:.05)*L*Math.sin(PI2*2.1*(Tn-.5));
  const squint=L*(.35+.4*c);
  const mx=W/2+dx*ch,my=gy+(12.5+o*.5+dy+Y0)*ch;
  if(gl.t>0){gl.t-=dt;gl.rr-=dt;if(gl.rr<=0&&gl.t>0)rollBands()}
  else{nextG-=dt*(1+L*1.5);if(nextG<=0){startGlitch(.4+rnd()*.6,.08+rnd()*.2);nextG=(.7+rnd()*1.6)*(reduced?4:1)}}
  if(prevTn<.6&&Tn>=.6&&!reduced)startGlitch(1,.35);
  prevTn=Tn;
  const g=gl.t>0?gl.i:0;
  const n=Math.floor((ph-Math.PI)/PI2);
  if(L>.35&&n!==lastN){lastN=n;burst(mx,my);if(rnd()<.6)spawnHA(mx,my);if(rnd()<.3&&!reduced)startGlitch(.5+rnd()*.5,.06+rnd()*.1)}
  const yT=12.5+o,sqz=1-.32*squint,pulse=.5+.5*Math.sin(ck*9),band=((ck/2.8)%1)*(R+12)-6,pdx=Math.sin(ck*1.7)*.7;
  const pc=g>0?.05*g:.004,tk=(ck*11)|0,tf=(ck*8)|0;
  rowOff.fill(0);
  if(g>0)for(const b of gl.bands)for(let q=0;q<b.h;q++){const j=b.j+q;if(j<R)rowOff[j]=b.o}
  for(let j=0;j<R;j++){const y=j+.5-Y0,ys=y-dy;
    for(let i=0;i<C;i++){
      const id=j*C+i,xs=(i+.5-C/2)*.5-dx-y*shear,ax=Math.abs(xs);
      const cr=xs*xs/289+(ys+7)*(ys+7)/225;
      const inF=ys>=2&&ys<=12.5&&ax<=13.5-(ys-2)*.5;
      const jaw=ys>=yT&&xs*xs/104+((ys-yT-1)/7.6)**2<=1;
      let t=0;
      if(cr<=1||inF||jaw||((ax-13)/3.6)**2+((ys-3.5)/2.6)**2<=1||(ax>=9.4&&ax<=11.2&&ys>=7&&ys<=yT+3))t=1;
      else if(o>.25&&ys>12.5&&ys<yT&&ax<9.2)t=2;
      if(t===1){
        const ex=((ax-7.6)/5.4)**2+((ys-.2)/(4.7*sqz))**2;
        if(ex<=1){t=2;const pr=Math.hypot(xs-(xs<0?-7.6:7.6)-pdx,ys-.6)/2.2;if(pr<=1){t=4;br[id]=pr}}
        else if(ys>=2.5&&ys<=7.8&&ax<=(ys-2.5)*.62&&!(ax<.45&&ys>5.2))t=2;
        else if(ys>=9.2&&ys<=12.5&&ax<=8.2&&inF)t=3;
        else if(jaw&&ys<=yT+3.4&&ax<=7.6)t=3;
        else if(cr<=1){
          const d=ax*1.25+Math.abs(ys+10);
          if(d<=2.7){t=5;br[id]=d<1.1?.2:.6}
          else if(ys<-3&&ax>3.5&&Math.min(segD(ax,ys,9,-16,12.5,-12.5),segD(ax,ys,12.5,-12.5,12.5,-6),segD(ax,ys,12.5,-6,14.2,-4.2),segD(ax,ys,5,-19,5,-14.5),segD(ax,ys,5,-14.5,8.4,-11))<.55){t=5;br[id]=.9}
          else if(ys<-9&&ys>-21&&Math.abs(xs-(3.2+(ys+22)*.22+Math.sin(ys*1.1)))<.45){t=6;br[id]=Math.cos(ys*1.1)}
        }
      }
      tp[id]=t;
      if(t===1||t===3){
        const nx=xs/18,ny=(ys+1)/22,nzz=Math.sqrt(Math.max(.04,1-nx*nx-ny*ny));
        let b=.18+.85*Math.max(0,-.45*nx-.5*ny+.7*nzz)+(nz[id]-.5)*.14;
        const e2=((ax-7.6)/5.4)**2+((ys-.2)/4.7)**2;if(e2>1&&e2<1.9)b*=.4+.6*(e2-1)/.9;
        const w=cr+.02*Math.sin(xs*1.7);if(ys<-5&&((w>.6&&w<.64)||(w>.82&&w<.85)))b*=.5;
        const dB=Math.abs(j-band);if(dB<1.6)b+=.35*(1-dB/1.6);
        if(t===3)b=Math.max(b,.72);
        br[id]=clamp(b,0,1);
      }
    }
  }
  cnt.fill(0);
  for(let j=0;j<R;j++)for(let i=0;i<C;i++){
    const id=j*C+i,t=tp[id];let cc=-1,s=" ";
    if(t===1||t===3){
      const nL=i>0?tp[id-1]:0,nR=i<C-1?tp[id+1]:0,nU=j>0?tp[id-C]:0,nD=j<R-1?tp[id+C]:0;
      if(!nL||!nR||!nU||!nD){s="#@%"[nz[id]*3|0];cc=RIM+Math.min(7,i/C*8|0)}
      else if(t===1&&(nL===2||nR===2||nU===2||nD===2||nL===4||nR===4||nU===4||nD===4)){s="=";cc=GRN+3}
      else{const b=br[id];if(t===3&&i%5===0){s="|";cc=BONE+2}else{s=RAMP[1+(b*8.99|0)];cc=BONE+(b*11.99|0)}}
    }else if(t===2){const r=hash(i+tk*7,j);if(r<.1){s=GLY[(r*1000|0)%GLY.length];cc=GRN+((r*60|0)%6)}}
    else if(t===4){const b=br[id];if(b<.35){s="@";cc=PUP+2}else if(b<.7){s="0";cc=PUP+(pulse>.5?1:0)}else{s="o";cc=PUP+3}}
    else if(t===5){const b=br[id];s=b<.4?"@":b<.7?"#":"=";cc=hash(i,j+tf)<.12?PUP+2:(i<C/2?PUP+3:PUP)}
    else if(t===6){s=br[id]>0?"/":"\\";cc=hash(i,j+tf)<.2?PUP+2:PUP+3}
    if(cc>=0){
      if(rnd()<pc){s=GLY[rnd()*GLY.length|0];cc=rnd()<.5?GRN+5:PUP+3}
      if(rowOff[j]!==0&&rnd()<.35)cc=rnd()<.5?PUP:PUP+3;
      bk[cc*N+cnt[cc]++]=id;
    }
    chs[id]=s;col[id]=cc;
  }
  ctx.clearRect(0,0,W,H);ctx.textAlign="center";ctx.textBaseline="middle";
  if(O.rain&&!lite)drawRain(dt,g);
  ctx.font=Math.round(ch*.92)+"px "+FONT;
  if(g>0&&!lite){const ab=(1.5+g*4)*Math.max(.6,ch/12);ctx.globalAlpha=.55;drawGrid(-ab,0,"rgb(255,43,214)");drawGrid(ab,0,"rgb(0,255,240)");ctx.globalAlpha=1}
  drawGrid(0,0,null);
  pAcc+=dt*(24+L*40+g*70);
  while(pAcc>=1){pAcc--;const a=rnd()*PI2,r=.85+rnd()*.35;emit(W/2+Math.cos(a)*17*ch*r,gy+(Y0-1+Math.sin(a)*23*r)*ch,(rnd()-.5)*ch*3,-ch*(1+rnd()*3),.8+rnd()*1.4,rnd()*4|0)}
  ctx.font=Math.round(ch*.85)+"px "+FONT;
  for(let k=0;k<NPT;k++){if(PL[k]<=0)continue;PL[k]-=dt;PX[k]+=PVX[k]*dt+(g>0?(rnd()-.5)*ch*.6:0);PY[k]+=PVY[k]*dt;
    ctx.globalAlpha=clamp(PL[k]/PM[k],0,1);ctx.fillStyle=PCOL[PC[k]];ctx.fillText(PCH[PG[k]],PX[k],PY[k])}
  for(let k=HAS.length-1;k>=0;k--){const h=HAS[k];h.l-=dt;if(h.l<=0){HAS.splice(k,1);continue}
    h.x+=h.vx*dt;h.y+=h.vy*dt;
    const a=clamp(h.l*2.2,0,1),sz=Math.round(ch*(1.5+.7*h.s)*(1+(1-h.l)*.3)),jt=g>0?(rnd()-.5)*ch*.5:0;
    ctx.font="700 "+sz+"px "+FONT;
    ctx.globalAlpha=a*.7;ctx.fillStyle="rgb(255,43,214)";ctx.fillText(h.t,h.x-3+jt,h.y);ctx.fillStyle="rgb(0,255,240)";ctx.fillText(h.t,h.x+3-jt,h.y);
    ctx.globalAlpha=a;ctx.fillStyle="#eafffd";ctx.shadowColor=h.c?"#ff2bd6":"#00fff0";ctx.shadowBlur=14;ctx.fillText(h.t,h.x,h.y);ctx.shadowBlur=0}
  for(let k=FR.length-1;k>=0;k--){const f=FR[k];f.l-=dt;if(f.l<=0){FR.splice(k,1);continue}
    ctx.globalAlpha=.55;ctx.fillStyle=f.c?"rgb(255,43,214)":"rgb(0,255,240)";ctx.fillRect(f.x,f.y,f.w,f.h)}
  if(g>0){ctx.globalAlpha=.5;ctx.fillStyle="rgb(0,255,240)";ctx.fillRect(0,gl.ty,W,2);if(g>.85&&rnd()<.3){ctx.globalAlpha=.07;ctx.fillRect(0,0,W,H)}}
  ctx.globalAlpha=1;
}
function goLite(){lite=true;O.rain=false;cv.style.filter=""}
function loop(now){
  raf=requestAnimationFrame(loop);
  if(now-last<1000/O.fps-2)return;
  const dt=Math.min(.1,(now-last)/1000);last=now;ck+=dt;
  const t0=performance.now();render(dt);
  avg=avg*.9+(performance.now()-t0)*.1;
  if(!lite&&avg>18&&++slow>25)goLite();
  if(!O.loop&&ck>=O.duration/1000&&!completed){
    completed=true;stop();
    if(typeof O.onComplete==="function")O.onComplete();
  }
}
function start(){if(running)return;running=true;last=performance.now();raf=requestAnimationFrame(loop)}
function stop(){running=false;cancelAnimationFrame(raf)}
function restart(){stop();ck=0;prevTn=0;lastN=0;completed=false;start()}
function seek(s){ck=s;render(0)}
const ro=typeof ResizeObserver==="function"?new ResizeObserver(resize):null;
if(ro)ro.observe(root);else window.addEventListener("resize",resize);
function destroy(){stop();if(ro)ro.disconnect();else window.removeEventListener("resize",resize);cv.remove()}
resize();start();
return{start,stop,restart,seek,destroy};
}
return{mount};
})();