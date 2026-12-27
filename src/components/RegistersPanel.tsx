import type { VMState } from "@core/types";
import { FLAG_FIRED, FLAG_HALTED, FLAG_ERROR } from "@core/types";

export default function RegistersPanel({ snap }: { snap: VMState }) {
  const flags = snap.flags;
  const flagList = [
    { name: "FIRED", on: !!(flags & FLAG_FIRED) },
    { name: "HALTED", on: !!(flags & FLAG_HALTED) },
    { name: "ERROR", on: !!(flags & FLAG_ERROR) },
  ];
  const bin = (flags & 0xff).toString(2).padStart(8, "0");

  const reg = (label: string, value: string, color: string) => (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--text-dim)" }}>
        {label}
      </span>
      <span className="font-mono text-sm font-bold" style={{ color }}>
        {value}
      </span>
    </div>
  );

  return (
    <section className="panel fade-in">
      <div className="panel-header">
        <span>Registers</span>
        {snap.lastInstruction && (
          <span className="ml-auto chip font-mono" style={{ color: "var(--amber)" }}>
            {snap.lastInstruction}
          </span>
        )}
      </div>
      <div className="p-3 grid grid-cols-2 gap-3">
        {reg("IP", String(snap.ip), "var(--teal)")}
        {reg("AXON", `${snap.axon.toFixed(1)} mV`, "var(--amber)")}
        {reg("TICK", String(snap.tick), "var(--violet)")}
        {reg("FLAGS", `0b${bin}`, "var(--teal)")}
        <div className="col-span-2 flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--text-dim)" }}>
            Flag bits
          </span>
          <div className="flex gap-1.5">
            {flagList.map((f) => (
              <span
                key={f.name}
                className="text-[10px] font-mono px-2 py-1 rounded"
                style={{
                  background: f.on ? "rgba(94,234,212,0.15)" : "#0d1320",
                  border: `1px solid ${f.on ? "var(--teal)" : "var(--edge)"}`,
                  color: f.on ? "var(--teal)" : "var(--text-dim)",
                }}
              >
                {f.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
