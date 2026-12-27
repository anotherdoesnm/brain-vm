import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import type { VMState } from "@core/types";

interface ConsolePanelProps {
  snap: VMState;
  onSend: (text: string) => void;
  onClearStdin: () => void;
}

export default function ConsolePanel({ snap, onSend, onClearStdin }: ConsolePanelProps) {
  const [text, setText] = useState("");
  const outRef = useRef<HTMLDivElement>(null);

  // autoscroll stdout to bottom
  useEffect(() => {
    const el = outRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [snap.stdout]);

  const send = () => {
    if (text.length === 0) return;
    onSend(text);
    setText("");
  };

  // Render stdout, showing non-printable chars as dots for visibility.
  const renderOut = (s: string) => {
    const chars: React.ReactNode[] = [];
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 32 || c > 126) {
        if (c === 10) chars.push(<br key={i} />);
        else chars.push(<span key={i} style={{ color: "#ee4488" }}>·</span>);
      } else {
        chars.push(<span key={i}>{s[i]}</span>);
      }
    }
    return chars;
  };

  // Render queued-but-unread stdin chars dimmed.
  const queued = snap.stdin;

  return (
    <section
      className="panel fade-in flex flex-col"
      style={{ height: "180px", flexShrink: 0 }}
    >
      <div className="panel-header">
        <span>Console</span>
        <span className="ml-auto chip">stdout / stdin</span>
        {queued.length > 0 && (
          <span
            className="chip font-mono"
            style={{ color: "var(--amber)", borderColor: "#5a4516", background: "#2a2110" }}
          >
            stdin: {queued.length} queued
          </span>
        )}
        {queued.length > 0 && (
          <button
            className="text-[10px] underline"
            style={{ color: "var(--text-dim)" }}
            onClick={onClearStdin}
          >
            clear
          </button>
        )}
      </div>
      <div
        ref={outRef}
        className="scroll-area flex-1 px-3 py-2 font-mono text-[12px] leading-relaxed"
        style={{ background: "#070a14", color: "#9be8c4", whiteSpace: "pre-wrap", wordBreak: "break-all" }}
      >
        {snap.stdout.length === 0 ? (
          <span style={{ color: "var(--text-dim)" }}>
            Program output appears here. Try the "Hello Brain" example.
          </span>
        ) : (
          renderOut(snap.stdout)
        )}
        {snap.error && (
          <div style={{ color: "#ff9b8a" }}>
            <br />
            [VM ERROR] {snap.error}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 px-3 py-2 border-t" style={{ borderColor: "var(--edge)" }}>
        <span className="font-mono text-[12px]" style={{ color: "var(--teal)" }}>
          stdin&gt;
        </span>
        <input
          className="input flex-1 font-mono"
          placeholder="type text, then Send to feed the VM (READ consumes one char per call)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
        />
        <button className="btn" onClick={send}>
          <Send size={13} /> Send
        </button>
      </div>
    </section>
  );
}
