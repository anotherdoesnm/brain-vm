import type { VMState } from "@core/types";

export default function SynapsesList({ snap }: { snap: VMState }) {
  return (
    <section className="panel fade-in flex flex-col min-h-0">
      <div className="panel-header">
        <span>Synapses</span>
        <span className="ml-auto chip">{snap.synapses.length}</span>
      </div>
      <div className="scroll-area max-h-56 flex-1">
        <table className="w-full text-[11px] font-mono">
          <thead className="sticky top-0" style={{ background: "var(--panel)" }}>
            <tr style={{ color: "var(--text-dim)" }}>
              <th className="text-left px-2 py-1.5 font-semibold">#</th>
              <th className="text-left px-2 py-1.5 font-semibold">Path</th>
              <th className="text-right px-2 py-1.5 font-semibold">Weight</th>
              <th className="text-right px-2 py-1.5 font-semibold">Delay</th>
            </tr>
          </thead>
          <tbody>
            {snap.synapses.length === 0 && (
              <tr>
                <td colSpan={4} className="px-2 py-3 text-center" style={{ color: "var(--text-dim)" }}>
                  No synapses.
                </td>
              </tr>
            )}
            {snap.synapses.map((s, i) => {
              const excitatory = s.weight >= 0;
              const hasSpike = snap.spikes.some((sp) => sp.from === s.from && sp.to === s.to);
              return (
                <tr key={i} style={{ borderTop: "1px solid var(--edge)" }}>
                  <td className="px-2 py-1" style={{ color: "var(--text-dim)" }}>
                    {i}
                  </td>
                  <td className="px-2 py-1">
                    <span style={{ color: "var(--teal)" }}>{s.from}</span>
                    <span style={{ color: "var(--text-dim)" }}>→</span>
                    <span style={{ color: "var(--teal)" }}>{s.to}</span>
                    {hasSpike && <span style={{ color: "var(--amber)" }}> ✦</span>}
                  </td>
                  <td
                    className="px-2 py-1 text-right"
                    style={{ color: excitatory ? "#22ee88" : "#ee4488" }}
                  >
                    {excitatory ? "+" : ""}
                    {s.weight}
                  </td>
                  <td className="px-2 py-1 text-right" style={{ color: "var(--text-dim)" }}>
                    {s.delay}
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
