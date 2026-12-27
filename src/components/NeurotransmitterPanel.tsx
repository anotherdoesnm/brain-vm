import type { VMState } from "@core/types";
import { NT_NAMES, NT_SYMBOLS } from "@core/types";

const COLORS = ["#fbbf24", "#a78bfa", "#ee4488", "#22ee88", "#5eead4"];
const HINTS = [
  "reward / motivation",
  "mood / inhibition",
  "main inhibitory",
  "main excitatory",
  "attention / speed",
];

export default function NeurotransmitterPanel({ snap }: { snap: VMState }) {
  return (
    <section className="panel fade-in">
      <div className="panel-header">
        <span>Neurotransmitters</span>
        <span className="ml-auto chip">50 = neutral</span>
      </div>
      <div className="p-3 flex flex-col gap-2.5">
        {snap.neurotransmitters.map((v, i) => {
          const pct = Math.max(0, Math.min(100, v));
          return (
            <div key={i} className="flex items-center gap-2.5">
              <div className="flex flex-col items-end w-14 shrink-0">
                <span
                  className="font-mono text-[11px] font-bold"
                  style={{ color: COLORS[i] }}
                >
                  {NT_SYMBOLS[i]}
                </span>
                <span className="text-[8px] leading-tight" style={{ color: "var(--text-dim)" }}>
                  {NT_NAMES[i]}
                </span>
              </div>
              <div className="flex-1 h-4 rounded relative overflow-hidden" style={{ background: "#0a0f1c", border: "1px solid var(--edge)" }}>
                <div
                  className="h-full rounded transition-all duration-150"
                  style={{
                    width: `${pct}%`,
                    background: `linear-gradient(90deg, ${COLORS[i]}55, ${COLORS[i]})`,
                    boxShadow: `0 0 10px ${COLORS[i]}88`,
                  }}
                />
                <span
                  className="absolute inset-0 flex items-center justify-end pr-1.5 font-mono text-[10px] font-bold"
                  style={{ color: "#fff" }}
                >
                  {pct.toFixed(0)}
                </span>
              </div>
              <span className="text-[8px] w-20 shrink-0" style={{ color: "var(--text-dim)" }}>
                {HINTS[i]}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
