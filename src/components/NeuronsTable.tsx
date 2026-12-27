import type { VMState } from "@core/types";

export default function NeuronsTable({ snap }: { snap: VMState }) {
  // Only show neurons that are "in use": declared/connected/fired/non-default.
  const rows = snap.neurons.filter((n) => {
    if (n.label) return true;
    if (n.fired) return true;
    if (n.refractory > 0) return true;
    if (Math.abs(n.potential - n.rest) > 0.5) return true;
    if (n.threshold !== -55) return true;
    if (n.rest !== -70) return true;
    return snap.synapses.some((s) => s.from === n.id || s.to === n.id);
  });

  return (
    <section className="panel fade-in flex flex-col min-h-0">
      <div className="panel-header">
        <span>Neurons</span>
        <span className="ml-auto chip">{rows.length} active</span>
      </div>
      <div className="scroll-area max-h-64 flex-1">
        <table className="w-full text-[11px] font-mono">
          <thead className="sticky top-0" style={{ background: "var(--panel)" }}>
            <tr style={{ color: "var(--text-dim)" }}>
              <th className="text-left px-2 py-1.5 font-semibold">ID</th>
              <th className="text-left px-2 py-1.5 font-semibold">Label</th>
              <th className="text-right px-2 py-1.5 font-semibold">Pot</th>
              <th className="text-right px-2 py-1.5 font-semibold">Thr</th>
              <th className="text-center px-2 py-1.5 font-semibold">Fire</th>
              <th className="text-right px-2 py-1.5 font-semibold">Ref</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-2 py-3 text-center" style={{ color: "var(--text-dim)" }}>
                  No active neurons. Compile &amp; load a program.
                </td>
              </tr>
            )}
            {rows.map((n) => {
              const fired = n.fired;
              const active = snap.activeNeuron === n.id;
              return (
                <tr
                  key={n.id}
                  style={{
                    background: fired
                      ? "rgba(251,191,36,0.10)"
                      : active
                        ? "rgba(94,234,212,0.08)"
                        : "transparent",
                    borderTop: "1px solid var(--edge)",
                  }}
                >
                  <td className="px-2 py-1" style={{ color: "var(--teal)" }}>
                    {n.id}
                  </td>
                  <td className="px-2 py-1" style={{ color: "var(--violet)" }}>
                    {n.label ?? "—"}
                  </td>
                  <td className="px-2 py-1 text-right" style={{ color: "#e2e8f0" }}>
                    {n.potential.toFixed(1)}
                  </td>
                  <td className="px-2 py-1 text-right" style={{ color: "var(--text-dim)" }}>
                    {n.threshold}
                  </td>
                  <td className="px-2 py-1 text-center">
                    {fired ? (
                      <span style={{ color: "var(--amber)" }}>●</span>
                    ) : n.refractory > 0 ? (
                      <span style={{ color: "var(--violet)" }}>○</span>
                    ) : (
                      <span style={{ color: "var(--text-dim)" }}>·</span>
                    )}
                  </td>
                  <td className="px-2 py-1 text-right" style={{ color: "var(--text-dim)" }}>
                    {n.refractory}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
