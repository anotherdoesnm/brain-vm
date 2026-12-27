import { useRef, useMemo } from "react";
import { EXAMPLES, type Example } from "@core/examples";

interface EditorProps {
  source: string;
  onSourceChange: (s: string) => void;
  onCompile: () => void;
  onLoadExample: (ex: Example) => void;
  error: string | null;
  errorLine: number | null;
  loaded: boolean;
  bytecodeLen: number;
  synapseCount: number;
}

export default function Editor({
  source,
  onSourceChange,
  onCompile,
  onLoadExample,
  error,
  errorLine,
  loaded,
  bytecodeLen,
  synapseCount,
}: EditorProps) {
  const taRef = useRef<HTMLTextAreaElement>(null);

  const lineCount = useMemo(() => source.split("\n").length, [source]);
  const lineNumbers = useMemo(
    () => Array.from({ length: lineCount }, (_, i) => i + 1).join("\n"),
    [lineCount],
  );

  return (
    <section className="panel flex flex-col min-h-0 fade-in" style={{ borderColor: "#2a1f4a" }}>
      <div className="panel-header" style={{ color: "var(--violet)", borderBottomColor: "#2a1f4a" }}>
        <span>Editor</span>
        <span style={{ color: "var(--text-dim)" }}>· BrainASM</span>
        <span className="ml-auto chip" style={{ color: "var(--violet)", borderColor: "#3a2a5e" }}>
          {loaded ? `${bytecodeLen}B` : "not loaded"}
        </span>
      </div>

      <div className="p-2.5 flex items-center gap-2 border-b" style={{ borderColor: "var(--edge)" }}>
        <select
          className="input flex-1"
          defaultValue=""
          onChange={(e) => {
            const ex = EXAMPLES.find((x) => x.id === e.target.value);
            if (ex) onLoadExample(ex);
            e.target.value = "";
          }}
          title="Load an example program"
        >
          <option value="" disabled>
            Load example...
          </option>
          {EXAMPLES.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>
        <button className="btn btn-violet" onClick={onCompile} title="Compile & load into VM">
          Compile &amp; Load
        </button>
      </div>

      <div className="flex min-h-0 flex-1 relative">
        <pre
          className="font-mono text-right select-none px-2 py-2"
          style={{
            color: "var(--text-dim)",
            fontSize: "12.5px",
            lineHeight: "1.5",
            margin: 0,
            background: "#0a0f1c",
            borderRight: "1px solid var(--edge)",
            minWidth: "38px",
          }}
          aria-hidden
        >
          {lineNumbers}
        </pre>
        <textarea
          ref={taRef}
          className="code flex-1 px-2 py-2"
          value={source}
          spellCheck={false}
          onChange={(e) => onSourceChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Tab") {
              e.preventDefault();
              const ta = taRef.current;
              if (!ta) return;
              const s = ta.selectionStart;
              const en = ta.selectionEnd;
              const nv = source.slice(0, s) + "  " + source.slice(en);
              onSourceChange(nv);
              requestAnimationFrame(() => {
                ta.selectionStart = ta.selectionEnd = s + 2;
              });
            }
          }}
        />
      </div>

      <div
        className="px-3 py-2 border-t text-[11px]"
        style={{
          borderColor: "var(--edge)",
          background: error ? "#2a1410" : "#0d1320",
          color: error ? "#ff9b8a" : "var(--text-dim)",
          minHeight: "40px",
        }}
      >
        {error ? (
          <span className="font-mono">
            {errorLine != null ? `Line ${errorLine + 1}: ` : ""}
            {error}
          </span>
        ) : loaded ? (
          <span>
            Program loaded — {bytecodeLen} bytes, {synapseCount} synapse(s). Press Step or Run.
          </span>
        ) : (
          <span>Write BrainASM and press Compile &amp; Load, or pick an example.</span>
        )}
      </div>
    </section>
  );
}
