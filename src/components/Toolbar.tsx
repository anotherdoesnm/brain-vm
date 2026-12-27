import { Play, Pause, SkipForward, RotateCcw, Gauge } from "lucide-react";

interface ToolbarProps {
  running: boolean;
  halted: boolean;
  blocked: boolean;
  speed: number;
  tick: number;
  onStep: () => void;
  onRun: () => void;
  onPause: () => void;
  onReset: () => void;
  onSpeedChange: (v: number) => void;
}

export default function Toolbar({
  running,
  halted,
  blocked,
  speed,
  tick,
  onStep,
  onRun,
  onPause,
  onReset,
  onSpeedChange,
}: ToolbarProps) {
  return (
    <header
      className="flex items-center gap-3 px-4 py-2.5 border-b"
      style={{ borderColor: "var(--edge)", background: "var(--panel-2)" }}
    >
      <div className="flex items-center gap-2.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, #a78bfa, #5eead4 60%, #0d9488)",
            boxShadow: "0 0 16px rgba(94,234,212,0.45)",
          }}
        >
          <span className="text-base font-bold" style={{ color: "#04201d" }}>
            B
          </span>
        </div>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-wide">Brain VM</div>
          <div className="text-[10px] uppercase tracking-widest" style={{ color: "var(--text-dim)" }}>
            neural bytecode machine
          </div>
        </div>
      </div>

      <div className="w-px h-7" style={{ background: "var(--edge)" }} />

      <div className="flex items-center gap-2">
        <button className="btn" onClick={onStep} disabled={running || halted} title="Execute one instruction">
          <SkipForward size={14} /> Step
        </button>
        {running ? (
          <button className="btn btn-primary pulse-run" onClick={onPause}>
            <Pause size={14} /> Pause
          </button>
        ) : (
          <button className="btn btn-primary" onClick={onRun} disabled={halted} title="Run continuously">
            <Play size={14} /> Run
          </button>
        )}
        <button className="btn btn-danger" onClick={onReset} title="Reset the machine">
          <RotateCcw size={14} /> Reset
        </button>
      </div>

      <div className="w-px h-7" style={{ background: "var(--edge)" }} />

      <div className="flex items-center gap-2">
        <Gauge size={14} style={{ color: "var(--text-dim)" }} />
        <span className="text-[11px]" style={{ color: "var(--text-dim)" }}>
          Speed
        </span>
        <input
          type="range"
          min={1}
          max={60}
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          className="w-28 accent-teal-400"
          style={{ accentColor: "var(--teal)" }}
        />
        <span
          className="font-mono text-xs w-16 text-center"
          style={{ color: "var(--teal)" }}
        >
          {speed} Hz
        </span>
      </div>

      <div className="ml-auto flex items-center gap-3">
        {blocked && (
          <span
            className="chip"
            style={{ color: "var(--amber)", borderColor: "#5a4516", background: "#2a2110" }}
          >
            BLOCKED ON READ
          </span>
        )}
        {halted && (
          <span
            className="chip"
            style={{ color: "#fda4d0", borderColor: "#6b2748", background: "#3b1d2e" }}
          >
            HALTED
          </span>
        )}
        <span className="font-mono text-xs" style={{ color: "var(--text-dim)" }}>
          TICK <span style={{ color: "var(--teal)" }}>{tick}</span>
        </span>
      </div>
    </header>
  );
}
