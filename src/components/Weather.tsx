import { useEffect, useRef } from 'react';
import { isReduceMotionEnabled, subscribeReduceMotion } from '../engine/motionPreferences';
import { mountScene } from '../engine/music';
import type { Cue } from '../engine/immersion';
import './immersion.css';

export function useSceneAudio({stage,sky,light}:Cue, priority:number, enabled=true) {
  useEffect(() => {
    if (enabled) return mountScene({stage,sky,light},priority);
  },[stage,sky,light,priority,enabled]);
}

// All distances are CSS pixels. Depth controls parallax, streak length and apparent speed.
function paint(g:CanvasRenderingContext2D, width:number, height:number, c:Cue, time:number) {
  const {sky,stage}=c;
  const gold=stage==='Ceremony' || stage==='Victory';
  const rain=!gold && (sky==='rain' || sky==='squall');
  const flow=sky==='squall' ? 1.8 : 1;
  const count=Math.min(230,Math.ceil(width*height/920)+26);
  const wrap=(x:number,w:number)=>((x%w)+w)%w;
  g.clearRect(0,0,width,height);
  let seed=733;
  function sample() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  function streak(x:number,y:number,dx:number,dy:number,color:string,size:number) {
    g.beginPath(); g.moveTo(x,y); g.lineTo(x+dx,y+dy); g.strokeStyle=color; g.lineWidth=size; g.stroke();
  }
  for (let i=0;i<count;i++) {
    const depth=.24+sample()*.76;
    const x=sample()*width,y=sample()*height;
    const t=time*depth;
    g.globalAlpha=depth*.7;
    if (gold) {
      const sway=Math.sin(t*2+i);
      g.fillStyle=i%3 ? '#ffd580' : '#fffce3';
      g.fillRect(x+12*sway, wrap(y-t*24,height),1+3*depth,1+3*Math.abs(sway));
    } else if (rain) {
      const v=320*flow;
      streak(wrap(x-t*v*flow*.22,width),wrap(y+t*v,height),-4*depth*flow,18*depth,'#bde1fc',depth);
    } else if (sky==='stars') {
      const z=1.04-wrap(depth+time*.045,1);
      const dx=(x-width/2)*.42/z,dy=(y-height/2)*.42/z;
      streak(width/2+dx,height/2+dy,dx*.012,dy*.012,'#deefff',1.3-z);
    } else if (sky==='traffic') {
      if(i>=12) break;
      const d=i%2 ? 1 : -1;
      const px=wrap(x+t*69*d,width+70)-35;
      const py=height*(.17+i*.038)+px*.04*d;
      streak(px,py,-d*depth*28,0,d===1?'#ffb06d':'#94e4ff',1.3*depth);
      g.fillStyle='#fff'; g.fillRect(px,py-1,3,2);
    } else if (sky==='mist' || sky==='fair' || sky==='dust') {
      if (i>6) break;
      const span=width*.42;
      const px=wrap(x+t*(sky==='dust'?70:13),width+2*span)-span;
      g.save(); g.translate(px,y); g.scale(1,.23);
      const haze=g.createRadialGradient(0,0,0,0,0,span);
      haze.addColorStop(0,sky==='dust'?'#ffc078a0':sky==='mist'?'#ddf5ffa0':'#fff7dc55');
      haze.addColorStop(1,'transparent');
      g.fillStyle=haze; g.fillRect(-span,-span,span*2,span*2); g.restore();
    } else {
      const rise=sky==='ash' || sky==='pollen';
      const speed=sky==='snow'?54:sky==='ash'?38:15;
      const px=wrap(x+12*Math.sin(i+t)+t*13,width);
      const py=wrap(y+(rise?-1:1)*t*speed,height);
      g.fillStyle=sky==='ash'?'#ff9838':sky==='pollen'?'#ffe889':'#f1fbff';
      g.beginPath(); g.arc(px,py,depth*1.8,0,Math.PI*2); g.fill();
    }
  }
  if (stage==='Orbit' || stage==='Ground') {
    for (let i=0;i<4;i++) {
      const k=wrap(i*.73+time*.52,1), d=i%2===0?1:-1;
      g.globalAlpha=Math.sin(Math.PI*k)*.8;
      const dy=height*(.32-i*.16);
      streak((d>0?k:1-k)*width,height*(.12+i*.21)+dy*k,-d*width*.12,-dy*.12,
        d>0?'#64ecff':'#ff9869',1.8);
    }
  }
  g.globalAlpha=1;
}

export function Weather({cue}:{cue:Cue}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const {stage,sky,light}=cue;
  useEffect(() => {
    const el=ref.current!;
    const g=el.getContext('2d');
    if (!g) return;
    const root=document.documentElement;
    let visible=false, frame=0, last=0, time=0;
    function draw() {
      const w=el.clientWidth,h=el.clientHeight;
      if (w && h) paint(g!,w,h,{stage,sky,light},time);
    }
    function loop(now:number) {
      if (now-last>=40) {
        time+=Math.min(80,now-last)/1000; last=now;
        draw();
      }
      frame=requestAnimationFrame(loop);
    }
    function sync() {
      cancelAnimationFrame(frame);
      const still=isReduceMotionEnabled() || root.dataset.vfxQuality==='performance';
      el.dataset.motion=still?'still':'live';
      const scale=still?1:Math.min(1.5,window.devicePixelRatio||1);
      el.width=Math.round(el.clientWidth*scale); el.height=Math.round(el.clientHeight*scale);
      g!.setTransform(scale,0,0,scale,0,0);
      draw();
      if (visible && !document.hidden && !still) frame=requestAnimationFrame(loop);
    }
    const size=new ResizeObserver(sync);
    size.observe(el);
    const viewport=new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; sync(); });
    viewport.observe(el);
    const prefs=new MutationObserver(sync);
    prefs.observe(root,{attributes:true,attributeFilter:['data-vfx-quality']});
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change',sync);
    const unsubscribe=subscribeReduceMotion(sync);
    document.addEventListener('visibilitychange',sync);
    sync();
    return ()=>{
      cancelAnimationFrame(frame); size.disconnect(); viewport.disconnect(); prefs.disconnect(); unsubscribe();
      motion.removeEventListener('change',sync);
      document.removeEventListener('visibilitychange',sync);
    };
  },[stage,sky,light]);
  return <div aria-hidden className="im-air" data-light={light} data-sky={sky} data-stage={stage}>
    <canvas ref={ref}/>
  </div>;
}
