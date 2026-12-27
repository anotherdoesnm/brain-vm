import { useEffect, useRef } from "react";
import type { Neuron, Synapse, Spike, VMState } from "@core/types";
import { DEFAULT_REST, DEFAULT_THRESHOLD } from "@core/vm";

interface BrainCanvasProps {
  snapshot: VMState;
}

const RADIUS = 22;

// which neurons to draw: declared, connected, recently active, or non-default
function visibleNeuronIds(snap: VMState): number[] {
  const set = new Set<number>();
  for (const s of snap.synapses) {
    set.add(s.from);
    set.add(s.to);
  }
  for (const n of snap.neurons) {
    if (n.label) set.add(n.id);
    if (n.threshold !== DEFAULT_THRESHOLD) set.add(n.id);
    if (n.rest !== DEFAULT_REST) set.add(n.id);
    if (n.fired) set.add(n.id);
    if (n.refractory > 0) set.add(n.id);
    if (Math.abs(n.potential - n.rest) > 0.5) set.add(n.id);
  }
  if (snap.activeNeuron != null) set.add(snap.activeNeuron);
  // Always include neuron 0 if nothing else, so the canvas is never empty.
  if (set.size === 0) set.add(0);
  return Array.from(set).sort((a, b) => a - b);
}

function potColor(p: number): string {
  const stops: Array<{ t: number; c: [number, number, number] }> = [
    { t: -90, c: [26, 42, 108] }, // deep blue
    { t: -70, c: [37, 99, 235] }, // blue
    { t: -55, c: [45, 212, 191] }, // cyan
    { t: -30, c: [134, 239, 172] }, // green
    { t: 0, c: [251, 191, 36] }, // amber
    { t: 25, c: [251, 146, 60] }, // orange
    { t: 50, c: [239, 68, 68] }, // red
  ];
  if (p <= stops[0].t) return rgb(stops[0].c);
  if (p >= stops[stops.length - 1].t) return rgb(stops[stops.length - 1].c);
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (p >= a.t && p <= b.t) {
      const f = (p - a.t) / (b.t - a.t);
      return rgb([
        Math.round(a.c[0] + (b.c[0] - a.c[0]) * f),
        Math.round(a.c[1] + (b.c[1] - a.c[1]) * f),
        Math.round(a.c[2] + (b.c[2] - a.c[2]) * f),
      ]);
    }
  }
  return rgb(stops[0].c);
}
function rgb(c: [number, number, number]): string {
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// cubic bezier point
function bezierPoint(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number,
) {
  const u = 1 - t;
  const x = u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x;
  const y = u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y;
  return { x, y };
}

export default function BrainCanvas({ snapshot }: BrainCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const snapRef = useRef<VMState>(snapshot);
  const posRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const visRef = useRef<number[]>([]);
  const rafRef = useRef<number>(0);
  const sizeRef = useRef<{ w: number; h: number; dpr: number }>({ w: 0, h: 0, dpr: 1 });

  snapRef.current = snapshot;

  // recompute layout when the visible set changes
  useEffect(() => {
    const vis = visibleNeuronIds(snapshot);
    visRef.current = vis;
  }, [snapshot]);

  // resize observer
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ro = new ResizeObserver(() => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sizeRef.current = { w: r.width, h: r.height, dpr };
      canvas.width = Math.max(1, Math.floor(r.width * dpr));
      canvas.height = Math.max(1, Math.floor(r.height * dpr));
      canvas.style.width = r.width + "px";
      canvas.style.height = r.height + "px";
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  // animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = (time: number) => {
      const snap = snapRef.current;
      const { w, h, dpr } = sizeRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // background
      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) / 1.1);
      bg.addColorStop(0, "#0d1426");
      bg.addColorStop(1, "#070a14");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // faint grid
      ctx.strokeStyle = "rgba(31,41,64,0.35)";
      ctx.lineWidth = 1;
      const grid = 40;
      ctx.beginPath();
      for (let x = 0; x < w; x += grid) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y < h; y += grid) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // layout visible neurons
      const vis = visRef.current;
      const cx = w / 2;
      const cy = h / 2;
      const pad = RADIUS + 28;
      const ringR = Math.min(w, h) / 2 - pad;
      const positions = new Map<number, { x: number; y: number }>();
      if (vis.length === 1) {
        positions.set(vis[0], { x: cx, y: cy });
      } else if (vis.length <= 16) {
        const n = vis.length;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
          positions.set(vis[i], { x: cx + Math.cos(ang) * ringR, y: cy + Math.sin(ang) * ringR });
        }
      } else {
        // grid
        const cols = Math.ceil(Math.sqrt(vis.length));
        const rows = Math.ceil(vis.length / cols);
        const gw = (w - pad * 2) / Math.max(1, cols - 1 || 1);
        const gh = (h - pad * 2) / Math.max(1, rows - 1 || 1);
        for (let i = 0; i < vis.length; i++) {
          const c = i % cols;
          const r = Math.floor(i / cols);
          positions.set(vis[i], { x: pad + c * gw, y: pad + r * gh });
        }
      }
      posRef.current = positions;

      const pos = (id: number) => positions.get(id);

      // draw synapses
      for (const s of snap.synapses) {
        const a = pos(s.from);
        const b = pos(s.to);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        // control points perpendicular offset for a nice curve
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const len = Math.hypot(dx, dy) || 1;
        const off = Math.min(40, len * 0.18);
        const nx = -dy / len;
        const ny = dx / len;
        const p1 = { x: a.x + dx * 0.3 + nx * off, y: a.y + dy * 0.3 + ny * off };
        const p2 = { x: a.x + dx * 0.7 + nx * off, y: a.y + dy * 0.7 + ny * off };

        const excitatory = s.weight >= 0;
        const color = excitatory ? "rgba(34,238,136," : "rgba(238,68,136,";
        const wScale = Math.min(5, Math.abs(s.weight) / 20 + 1);

        // base line
        ctx.strokeStyle = color + "0.35)";
        ctx.lineWidth = wScale;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, b.x, b.y);
        ctx.stroke();

        // flowing dashes for active spikes on this synapse
        const hasSpike = snap.spikes.some((sp) => sp.from === s.from && sp.to === s.to);
        if (hasSpike) {
          ctx.strokeStyle = color + "0.9)";
          ctx.lineWidth = wScale + 0.6;
          ctx.setLineDash([6, 10]);
          ctx.lineDashOffset = -(time / 30) % 16;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, b.x, b.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // arrowhead near 'to'
        const tip = bezierPoint(a, p1, p2, b, 0.92);
        const tdx = b.x - tip.x;
        const tdy = b.y - tip.y;
        const tl = Math.hypot(tdx, tdy) || 1;
        const ux = tdx / tl;
        const uy = tdy / tl;
        const ah = 8;
        const aw = 5;
        ctx.fillStyle = color + "0.85)";
        ctx.beginPath();
        ctx.moveTo(b.x - ux * (RADIUS + 2), b.y - uy * (RADIUS + 2));
        ctx.lineTo(
          b.x - ux * (RADIUS + 2 + ah) - uy * aw,
          b.y - uy * (RADIUS + 2 + ah) + ux * aw,
        );
        ctx.lineTo(
          b.x - ux * (RADIUS + 2 + ah) + uy * aw,
          b.y - uy * (RADIUS + 2 + ah) - ux * aw,
        );
        ctx.closePath();
        ctx.fill();
      }

      // draw traveling sparks for in-flight spikes
      for (const sp of snap.spikes) {
        const a = pos(sp.from);
        const b = pos(sp.to);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const off = Math.min(40, len * 0.18);
        const p1 = { x: a.x + dx * 0.3 + nx * off, y: a.y + dy * 0.3 + ny * off };
        const p2 = { x: a.x + dx * 0.7 + nx * off, y: a.y + dy * 0.7 + ny * off };
        // progress based on real time, spread by spike id
        const phase = ((time / 600) + (sp.id % 1000) * 0.13) % 1;
        const pt = bezierPoint(a, p1, p2, b, phase);
        const excitatory = sp.weight >= 0;
        ctx.fillStyle = excitatory ? "#7dffba" : "#ff8fb6";
        ctx.shadowColor = excitatory ? "#22ee88" : "#ee4488";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // draw neurons
      for (const id of vis) {
        const p = pos(id);
        if (!p) continue;
        const n: Neuron | undefined = snap.neurons[id];
        if (!n) continue;
        const isActive = snap.activeNeuron === id;

        // glow when fired
        if (n.fired) {
          ctx.shadowColor = "rgba(251,191,36,0.95)";
          ctx.shadowBlur = 26;
        } else if (n.refractory > 0) {
          ctx.shadowColor = "rgba(167,139,250,0.5)";
          ctx.shadowBlur = 12;
        }
        ctx.fillStyle = potColor(n.potential);
        ctx.beginPath();
        ctx.arc(p.x, p.y, RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // inner ring for threshold proximity
        const thr = n.threshold;
        const proximity = Math.max(0, Math.min(1, (n.potential - n.rest) / (thr - n.rest || 1)));
        ctx.strokeStyle = `rgba(255,255,255,${0.15 + proximity * 0.5})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, RADIUS - 4, 0, Math.PI * 2);
        ctx.stroke();

        // active ring (white)
        if (isActive) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, RADIUS + 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        // refractory dashed ring
        if (n.refractory > 0) {
          ctx.strokeStyle = "rgba(167,139,250,0.8)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, RADIUS + 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // label
        ctx.fillStyle = n.fired ? "#1a1205" : "rgba(255,255,255,0.92)";
        ctx.font = "bold 11px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const label = n.label ?? String(id);
        ctx.fillText(label, p.x, p.y);
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <section className="panel flex flex-col min-h-0 fade-in">
      <div className="panel-header">
        <span>Neural Field</span>
        <span style={{ color: "var(--text-dim)" }}>· live canvas</span>
        <span className="ml-auto chip">{visRef.current.length || 0} neurons</span>
      </div>
      <div ref={wrapRef} className="flex-1 min-h-0 relative">
        <canvas ref={canvasRef} className="block w-full h-full" />
        <div
          className="absolute bottom-2 left-3 text-[10px] font-mono pointer-events-none"
          style={{ color: "var(--text-dim)" }}
        >
          fill = membrane potential · glow = fired · white ring = active · dashed ring = refractory
        </div>
      </div>
    </section>
  );
}

// re-export for type-only use if needed
export type { Spike, Synapse };
