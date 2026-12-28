import React, { useEffect, useRef } from 'react';
import { isReduceMotionEnabled, subscribeReduceMotion } from '../../engine/motionPreferences';
import {
  paintAtmosphereMotes,
  paintBackdrop,
  paintCornerBevels,
  paintVignette,
  subscribeBackdropReady,
  type BackdropKey,
} from './canvasArt';

export const BackdropCanvas: React.FC<{
  backdrop: BackdropKey;
  dim?: number;
  tint?: string;
  moteColor?: string;
  moteCount?: number;
  cornerColor?: string;
  animated?: boolean;
  className?: string;
}> = ({
  backdrop,
  dim = 0.46,
  tint,
  moteColor = 'rgba(255,220,160,0.45)',
  moteCount = 14,
  cornerColor = 'rgba(226,161,56,0.4)',
  animated = true,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const root=document.documentElement;
    const reduced=()=>!animated||isReduceMotionEnabled()||root.dataset.vfxQuality==='performance';
    let visible=true, raf=0,lastDraw=0,elapsed=0;
    const paintFrame = () => {
      const t = reduced() ? 0 : elapsed;
      const w = c.width;
      const h = c.height;
      paintBackdrop(ctx, w, h, backdrop, {
        dim,
        tint,
        driftX: reduced() ? 0 : Math.sin(t * 0.18) * 5,
        zoom: 1.04,
      });
      if (moteCount > 0) {
        paintAtmosphereMotes(ctx, w, h, t, moteCount, moteColor, -8);
      }
      paintVignette(ctx, w, h, 0.45);
      paintCornerBevels(ctx, w, h, cornerColor);
    };

    const draw=(now:number)=>{
      if(reduced()||document.hidden||!visible){raf=0;return;}
      if(now-lastDraw>=55){elapsed+=Math.min(80,now-lastDraw)/1000; lastDraw=now;paintFrame();}
      raf=window.requestAnimationFrame(draw);
    };
    const sync=()=>{
      if(raf)window.cancelAnimationFrame(raf);raf=0;
      c.dataset.ambientMode=reduced()?'still':document.hidden||!visible?'paused':'live';
      lastDraw=performance.now();
      paintFrame();
      if(!reduced()&&!document.hidden&&visible)raf=window.requestAnimationFrame(draw);
    };
    const unsub=subscribeBackdropReady(()=>paintFrame());
    const unsubMotion=subscribeReduceMotion(sync);
    const viewport=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}):null;
    viewport?.observe(c);
    const prefs=new MutationObserver(sync);
    prefs.observe(root,{attributes:true,attributeFilter:['data-vfx-quality','data-reduce-motion']});
    document.addEventListener('visibilitychange',sync);
    sync();
    return ()=>{
      unsub();unsubMotion();viewport?.disconnect();prefs.disconnect();
      document.removeEventListener('visibilitychange',sync);
      if(raf)window.cancelAnimationFrame(raf);
    };
  }, [backdrop, dim, tint, moteColor, moteCount, cornerColor, animated]);

  return (
    <canvas
      ref={ref}
      width={640}
      height={360}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${className}`}
    />
  );
};
