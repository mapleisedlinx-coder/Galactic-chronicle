import React, { useEffect, useRef, useState } from 'react';
import { Focus, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { GALACTIC_CARTOGRAPHY as chart } from '../engine/galaxyTerritories';
import { designFor, initialCamera, projection, relief } from '../engine/starlight';
import type { QuickTravelPlanetEntry as World } from '../engine/types';

type Props = {
  entries: World[];
  selected: string;
  select: (id: string) => void;
  era: string;
  sieges: Map<string, unknown>;
};
const dust = Array.from({ length: 1700 }, (_, i) => {
  const r = Math.sqrt(i / 1700) * 460,
    angle = i * 2.399963 + Math.floor(i % 5) * 1.257;
  const a = Math.floor(i % 5) * 1.257 + r / 84 + Math.sin(angle) * 0.21 + Math.cos(i * 34) * 0.24;
  return [Math.cos(a) * r, Math.sin(a) * r * 0.78, relief('dust' + i) * 0.64];
});
type Point = ReturnType<ReturnType<typeof projection>>;
type Target = Point & { entry: World };
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));
const { coreCenterX: cx, coreCenterY: cy } = chart.grid;

export function StarAtlas({ entries, selected, select, era, sieges }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [camera, setCamera] = useState(initialCamera);
  const [follow, setFollow] = useState(false);
  const [paused, pause] = useState(false);
  const [reduced, reduce] = useState(false);
  const [traffic, showTraffic] = useState(true);
  const [laneId, chooseLane] = useState('');
  const hits = useRef<Target[]>([]);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    turn: boolean;
    start: typeof camera;
  } | null>(null);
  const clock = useRef(0);
  const zoom = (scale: number) =>
    setCamera((old) => ({ ...old, zoom: clamp(old.zoom * scale, 0.75, 5) }));
  const reset = () => {
    setCamera(initialCamera);
    setFollow(false);
  };
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () =>
      reduce(media.matches || document.documentElement.dataset.reduceMotion === 'true');
    const obs = new MutationObserver(update);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-reduce-motion'],
    });
    media.addEventListener('change', update);
    update();
    return () => {
      obs.disconnect();
      media.removeEventListener('change', update);
    };
  }, []);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const theme = designFor(era);
    const origin = follow ? entries.find((e) => e.planet.id === selected)?.planet : null;
    const x0 = (origin?.mapX ?? cx) - cx,
      y0 = (origin?.mapY ?? cy) - cy,
      z0 = origin ? relief(origin.id) : 0;
    let frame = 0,
      visible = false,
      last = 0;
    function render(g: CanvasRenderingContext2D) {
      const w = g.canvas.clientWidth,
        h = g.canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (g.canvas.width !== Math.floor(w * dpr) || g.canvas.height !== Math.floor(h * dpr)) {
        g.canvas.width = w * dpr;
        g.canvas.height = h * dpr;
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const view = projection(camera, w, h);
      const xyz = (x: number, y: number, z: number) => view(x - x0, y - y0, z - z0);
      const pts = entries
        .map((entry) => ({
          ...xyz(
            (entry.planet.mapX ?? cx) - cx,
            (entry.planet.mapY ?? cy) - cy,
            relief(entry.planet.id),
          ),
          entry,
        }))
        .sort((a, b) => a.depth - b.depth);
      const byId = new Map(pts.map((p) => [p.entry.planet.id, p]));
      hits.current = pts;
      const core = xyz(0, 0, 0);
      const light = g.createRadialGradient(
        core.x,
        core.y,
        0,
        core.x,
        core.y,
        Math.max(1, core.k * 360),
      );
      light.addColorStop(0, '#fff6eaae');
      light.addColorStop(0.12, theme.light + '55');
      light.addColorStop(0.43, '#407cc130');
      light.addColorStop(1, '#2e5fb400');
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#aad4ff73';
      for (const [x, y, z] of dust) {
        const p = xyz(x, y, z);
        g.fillRect(p.x, p.y, 1, 1);
      }
      g.strokeStyle = '#92b9ee36';
      g.lineWidth = 0.8;
      for (const ring of chart.galacticRings) {
        g.beginPath();
        for (let i = 0; i <= 90; i++) {
          const a = (i * Math.PI) / 45,
            p = xyz(Math.cos(a) * ring.rx, Math.sin(a) * ring.ry, 0);
          g.lineTo(p.x, p.y);
        }
        g.stroke();
      }
      for (const [n, lane] of chart.namedHyperlanes.entries()) {
        const path = lane.planets.map((id) => byId.get(id));
        if (laneId && laneId !== lane.id) continue;
        g.strokeStyle = lane.color;
        g.lineWidth = laneId ? 2 : 1.25;
        g.globalAlpha = laneId ? 0.94 : 0.62;
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1],
            b = path[i];
          if (!a || !b) continue;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
        g.globalAlpha = 1;
        if (!traffic) continue;
        const t = (clock.current / 3600 + n * 1.65 + 0.45) % (path.length - 1);
        const a = path[Math.floor(t)],
          b = path[Math.floor(t) + 1];
        if (!a || !b) continue;
        g.save();
        g.translate(a.x + (b.x - a.x) * (t % 1), a.y + (b.y - a.y) * (t % 1));
        g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        g.fillStyle = lane.color;
        g.shadowColor = lane.color;
        g.shadowBlur = 6;
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(-3, side * 4);
          g.lineTo(-9, side * 4 - 2);
          g.lineTo(-9, side * 4 + 2);
          g.fill();
        }
        g.fillStyle = '#fff';
        const tail = theme.shape === 'wing' ? 6 : theme.shape === 'fork' ? 4 : 2;
        g.beginPath();
        g.moveTo(7, 0);
        g.lineTo(-5, tail);
        g.lineTo(-2, 0);
        g.lineTo(-5, -tail);
        g.fill();
        g.restore();
      }
      const important = (p: Target) =>
        p.entry.planet.id === selected
          ? 4
          : p.entry.isHomeBase
            ? 3
            : sieges.has(p.entry.planet.id)
              ? 2
              : laneId
                ? Number(
                    chart.namedHyperlanes
                      .find((l) => l.id === laneId)
                      ?.planets.includes(p.entry.planet.id),
                  )
                : [
                      'coruscant',
                      'hoth',
                      'tatooine',
                      'ryloth',
                      'naboo',
                      'mandalore',
                      'yavin_4',
                      'korriban',
                      'corellia',
                    ].includes(p.entry.planet.id)
                  ? 1
                  : 0;
      for (const p of pts) {
        const rank = important(p);
        const color =
          rank === 4 ? '#ffdb8f' : rank === 3 ? '#71ffcd' : rank === 2 ? '#ff8177' : theme.light;
        g.fillStyle = color;
        g.strokeStyle = color;
        g.lineWidth = 1.25;
        g.beginPath();
        g.arc(p.x, p.y, rank > 1 ? 3.6 : clamp(p.k * 2, 1.35, 3), 0, Math.PI * 2);
        g.fill();
        if (rank > 1) {
          g.beginPath();
          g.arc(p.x, p.y, rank === 4 ? 10 : 7, 0, Math.PI * 2);
          g.stroke();
        }
        if (sieges.has(p.entry.planet.id)) {
          g.strokeStyle = '#ff8177';
          g.strokeRect(p.x - 9, p.y - 9, 18, 18);
        }
      }
      const boxes: { x: number; y: number; w: number }[] = [];
      g.font = '600 11px system-ui';
      for (const p of [...pts].sort((a, b) => important(b) - important(a))) {
        if (p.x < 0 || p.x > w || p.y < 0 || p.y > h || (!important(p) && camera.zoom < 1.4))
          continue;
        const name = p.entry.planet.name,
          tw = g.measureText(name).width + 10;
        const x = clamp(p.x - tw / 2, 1, w - tw - 1),
          y = p.y < 36 ? p.y + 15 : p.y - 32;
        if (boxes.some((b) => Math.abs(b.y - y) < 20 && x < b.x + b.w + 3 && x + tw + 3 > b.x))
          continue;
        boxes.push({ x, y, w: tw });
        g.fillStyle = '#050c1ce0';
        g.fillRect(x, y, tw, 18);
        g.fillStyle = important(p) === 4 ? '#ffdb8f' : '#ecf8ff';
        g.fillText(name, x + 5, y + 13);
      }
    }
    const tick = (time: number) => {
      if (!visible || document.hidden) return;
      if (time - last >= 40) {
        clock.current += last ? Math.min(100, time - last) : 0;
        last = time;
        render(ctx);
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      last = 0;
      render(ctx);
      if (visible && !paused && !reduced && traffic && !document.hidden)
        frame = requestAnimationFrame(tick);
    };
    const resize = new ResizeObserver(start);
    const observe = new IntersectionObserver(([v]) => {
      visible = v.isIntersecting;
      start();
    });
    resize.observe(el);
    observe.observe(el);
    document.addEventListener('visibilitychange', start);
    start();
    return () => {
      resize.disconnect();
      observe.disconnect();
      document.removeEventListener('visibilitychange', start);
      cancelAnimationFrame(frame);
    };
  }, [camera, follow, entries, selected, era, sieges, paused, reduced, traffic, laneId]);
  return (
    <section data-testid="star-atlas" className="sl-atlas">
      <select value={selected} aria-label="Locate a world" onChange={(e) => select(e.target.value)}>
        {[...entries]
          .sort((a, b) => a.planet.name.localeCompare(b.planet.name))
          .map(({ planet: p, isHomeBase }) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {isHomeBase ? ' · Home' : ''}
              {sieges.has(p.id) ? ' · Siege' : ''}
            </option>
          ))}
      </select>
      <canvas
        ref={canvas}
        aria-label="3D galaxy. Use the arrow keys to rotate, plus and minus to zoom, Home to reset, or choose a world above."
        tabIndex={0}
        onKeyDown={(e) => {
          if (
            !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Home'].includes(
              e.key,
            )
          )
            return;
          e.preventDefault();
          if (e.key === 'Home') return reset();
          if (['+', '=', '-'].includes(e.key)) return zoom(e.key === '-' ? 0.8 : 1.25);
          setCamera({
            ...camera,
            yaw: camera.yaw + (e.key === 'ArrowLeft' ? -0.18 : e.key === 'ArrowRight' ? 0.18 : 0),
            pitch: clamp(
              camera.pitch + (e.key === 'ArrowUp' ? -0.12 : e.key === 'ArrowDown' ? 0.12 : 0),
              -0.45,
              1.4,
            ),
          });
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            start: camera,
            turn: false,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (!d.turn && Math.hypot(dx, dy) < 5) return;
          d.turn = true;
          setCamera({
            ...d.start,
            yaw: d.start.yaw + dx * 0.009,
            pitch: clamp(d.start.pitch + dy * 0.008, -0.45, 1.4),
          });
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          drag.current = null;
          if (d.turn) return;
          const rect = e.currentTarget.getBoundingClientRect();
          let best = 19,
            id = '';
          for (const p of hits.current) {
            const dist = Math.hypot(p.x - e.clientX + rect.left, p.y - e.clientY + rect.top);
            if (dist <= best) {
              best = dist;
              id = p.entry.planet.id;
            }
          }
          if (id) select(id);
        }}
      />
      <div className="sl-tools">
        <button aria-label="Zoom out" onClick={() => zoom(0.75)}>
          <Minus size={17} />
        </button>
        <button aria-label="Zoom in" onClick={() => zoom(1.33)}>
          <Plus size={17} />
        </button>
        <button
          aria-label="Center on selection"
          aria-pressed={follow}
          onClick={() => setFollow(!follow)}
        >
          <Focus size={17} />
        </button>
        <button aria-label="Reset view" onClick={reset}>
          <RotateCcw size={16} />
        </button>
        {!reduced && traffic && (
          <button
            aria-label={paused ? 'Resume fleets' : 'Pause fleets'}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        )}
      </div>
      <p>Drag to orbit · Tap a star to inspect</p>
      <div className="sl-key">
        <button onClick={() => showTraffic(!traffic)} aria-pressed={traffic}>
          Fleet traffic {traffic ? 'on' : 'off'}
        </button>{' '}
        <span>Gold selection · Mint home · Red siege</span>
      </div>
      <details>
        <summary>
          {chart.namedHyperlanes.find((l) => l.id === laneId)?.name ?? 'All hyperlanes'} · Simulated
          patrols
        </summary>
        <select
          aria-label="Highlight a hyperlane"
          value={laneId}
          onChange={(e) => chooseLane(e.target.value)}
        >
          <option value="">All {chart.namedHyperlanes.length} routes</option>
          {chart.namedHyperlanes.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        {chart.namedHyperlanes
          .find((l) => l.id === laneId)
          ?.planets.map((id) => {
            const stop = entries.find((e) => e.planet.id === id);
            return stop ? (
              <button
                key={id}
                className="sl-stop"
                aria-pressed={selected === id}
                onClick={() => select(id)}
              >
                {stop.planet.name}
              </button>
            ) : null;
          })}
      </details>
    </section>
  );
}
