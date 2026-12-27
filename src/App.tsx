import { useCallback, useEffect, useRef, useState } from "react";
import { BrainVM } from "@core/vm";
import type { VMState } from "@core/types";
import { EXAMPLES, DEFAULT_EXAMPLE, type Example } from "@core/examples";
import Toolbar from "@/components/Toolbar";
import Editor from "@/components/Editor";
import BrainCanvas from "@/components/BrainCanvas";
import RegistersPanel from "@/components/RegistersPanel";
import NeurotransmitterPanel from "@/components/NeurotransmitterPanel";
import NeuronsTable from "@/components/NeuronsTable";
import SynapsesList from "@/components/SynapsesList";
import ConsolePanel from "@/components/ConsolePanel";

function emptySnapshot(vm: BrainVM): VMState {
  return vm.getSnapshot();
}

export default function App() {
  const vmRef = useRef<BrainVM | null>(null);
  if (!vmRef.current) vmRef.current = new BrainVM();
  const vm = vmRef.current;

  const [source, setSource] = useState<string>(DEFAULT_EXAMPLE.code);
  const [snap, setSnap] = useState<VMState>(() => emptySnapshot(vm));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(8);
  const [error, setError] = useState<string | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const sync = useCallback(() => {
    setSnap(vm.getSnapshot());
  }, [vm]);

  // compile & load current source
  const compileAndLoad = useCallback(() => {
    const r = vm.compile(source);
    if (!r.ok) {
      setError(r.error ?? "compile error");
      setErrorLine(r.errorLine ?? null);
      setLoaded(false);
      setSnap(vm.getSnapshot());
      return;
    }
    setError(null);
    setErrorLine(null);
    vm.loadProgram(r.bytecode!, r.memConfig!);
    setLoaded(true);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
      setRunning(false);
    }
    setSnap(vm.getSnapshot());
  }, [source, vm]);

  // initial load on mount
  useEffect(() => {
    compileAndLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearInterval_ = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startLoop = useCallback(() => {
    clearInterval_();
    const period = Math.max(16, Math.round(1000 / speedRef.current));
    intervalRef.current = setInterval(() => {
      const s = vm.getSnapshot();
      if (s.halted) {
        clearInterval_();
        setRunning(false);
        setSnap(s);
        return;
      }
      if (s.blocked) {
        // waiting on stdin; don't burn cycles re-rendering
        return;
      }
      vm.step();
      setSnap(vm.getSnapshot());
    }, period);
  }, [clearInterval_, vm]);

  const onStep = useCallback(() => {
    if (vm.getSnapshot().halted) return;
    vm.step();
    setSnap(vm.getSnapshot());
  }, [vm]);

  const onRun = useCallback(() => {
    if (vm.getSnapshot().halted) return;
    setRunning(true);
    startLoop();
  }, [startLoop, vm]);

  const onPause = useCallback(() => {
    setRunning(false);
    clearInterval_();
    setSnap(vm.getSnapshot());
  }, [clearInterval_, vm]);

  const onReset = useCallback(() => {
    clearInterval_();
    setRunning(false);
    vm.reset();
    setSnap(vm.getSnapshot());
  }, [clearInterval_, vm]);

  // restart run loop when speed changes while running
  useEffect(() => {
    if (running) startLoop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speed]);

  useEffect(() => {
    return () => clearInterval_();
  }, [clearInterval_]);

  const onLoadExample = useCallback(
    (ex: Example) => {
      setSource(ex.code);
      // compile after state update
      setTimeout(() => {
        const r = vm.compile(ex.code);
        if (!r.ok) {
          setError(r.error ?? "compile error");
          setErrorLine(r.errorLine ?? null);
          setLoaded(false);
          setSnap(vm.getSnapshot());
          return;
        }
        setError(null);
        setErrorLine(null);
        clearInterval_();
        setRunning(false);
        vm.loadProgram(r.bytecode!, r.memConfig!);
        setLoaded(true);
        setSnap(vm.getSnapshot());
      }, 0);
    },
    [vm, clearInterval_],
  );

  const onSend = useCallback(
    (text: string) => {
      vm.pushStdin(text);
      setSnap(vm.getSnapshot());
    },
    [vm],
  );

  const onClearStdin = useCallback(() => {
    vm.clearStdin();
    setSnap(vm.getSnapshot());
  }, [vm]);

  return (
    <main className="h-screen w-screen flex flex-col" style={{ background: "var(--bg)" }}>
      <Toolbar
        running={running}
        halted={snap.halted}
        blocked={snap.blocked}
        speed={speed}
        tick={snap.tick}
        onStep={onStep}
        onRun={onRun}
        onPause={onPause}
        onReset={onReset}
        onSpeedChange={setSpeed}
      />

      <div className="flex-1 min-h-0 p-2.5 flex flex-col gap-2.5">
        <div className="grid-main flex-1 min-h-0">
          <Editor
            source={source}
            onSourceChange={setSource}
            onCompile={compileAndLoad}
            onLoadExample={onLoadExample}
            error={error}
            errorLine={errorLine}
            loaded={loaded}
            bytecodeLen={snap.bytecode.length}
            synapseCount={snap.synapses.length}
          />

          <BrainCanvas snapshot={snap} />

          <div className="scroll-area flex flex-col gap-2.5 min-h-0 overflow-y-auto pr-1">
            <RegistersPanel snap={snap} />
            <NeurotransmitterPanel snap={snap} />
            <NeuronsTable snap={snap} />
            <SynapsesList snap={snap} />
          </div>
        </div>

        <ConsolePanel snap={snap} onSend={onSend} onClearStdin={onClearStdin} />
      </div>
    </main>
  );
}
