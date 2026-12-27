import { describe, expect, it } from "vitest";
import { BrainVM } from "./vm";
import { EXAMPLES } from "./examples";

function load(source: string): BrainVM {
  const vm = new BrainVM();
  const result = vm.compile(source);
  if (!result.ok) throw new Error(result.error);
  vm.loadProgram(result.bytecode!, result.memConfig!);
  return vm;
}

interface RunResult {
  vm: BrainVM;
  steps: number;
  firedCount: number;
}

function run(source: string, maxSteps: number, stdin = ""): RunResult {
  const vm = load(source);
  if (stdin) vm.pushStdin(stdin);
  let steps = 0;
  let firedCount = 0;
  while (steps < maxSteps) {
    const before = vm.getSnapshot();
    if (before.halted || before.blocked) break;
    vm.step();
    steps++;
    const after = vm.getSnapshot();
    if (after.neurons[0].fired) firedCount++;
  }
  return { vm, steps, firedCount };
}

function runExample(id: string, maxSteps: number, stdin = ""): RunResult {
  const ex = EXAMPLES.find((e) => e.id === id);
  if (!ex) throw new Error(`Unknown example ${id}`);
  return run(ex.code, maxSteps, stdin);
}

function step(vm: BrainVM, count: number): void {
  for (let i = 0; i < count; i++) vm.step();
}

describe("built-in examples", () => {
  it("Hello Brain prints BRAIN and halts", () => {
    const { vm } = runExample("hello", 100);
    const snap = vm.getSnapshot();
    expect(snap.stdout).toBe("BRAIN");
    expect(snap.halted).toBe(true);
    expect(snap.error).toBeNull();
  });

  it("Echo Loop echoes stdin and blocks on empty input", () => {
    const { vm } = runExample("echo", 100, "hi");
    const snap = vm.getSnapshot();
    expect(snap.stdout).toBe("hi");
    expect(snap.blocked).toBe(true);
    expect(snap.error).toBeNull();
  });

  it("Two-Neuron AND gate outputs 10", () => {
    const { vm } = runExample("and", 1000);
    const snap = vm.getSnapshot();
    expect(snap.stdout).toBe("10");
    expect(snap.halted).toBe(true);
    expect(snap.error).toBeNull();
  });

  it("Catapult Counter outputs 7", () => {
    const { vm } = runExample("counter", 1000);
    const snap = vm.getSnapshot();
    expect(snap.stdout).toBe("7");
    expect(snap.halted).toBe(true);
    expect(snap.error).toBeNull();
  });

  it("Chain Reaction propagates without errors", () => {
    const { vm } = runExample("chain", 500);
    const snap = vm.getSnapshot();
    expect(snap.error).toBeNull();
    expect(snap.halted).toBe(false);
    expect(snap.tick).toBeGreaterThan(0);
  });

  it("Inhibitory Oscillator keeps firing without errors", () => {
    const { vm, firedCount } = runExample("oscillator", 500);
    expect(vm.getSnapshot().error).toBeNull();
    expect(firedCount).toBeGreaterThan(0);
  });
});

describe("VM instructions", () => {
  it("ADD, SUB and MOV operate on neuron potentials", () => {
    const { vm } = run("ADD 3 10\nSUB 3 4\nMOV 3 4\nHALT", 20);
    const snap = vm.getSnapshot();
    expect(snap.neurons[3].potential).toBe(-64);
    expect(snap.neurons[4].potential).toBe(-64);
    expect(snap.halted).toBe(true);
  });

  it("LOAD and STORE move values through AXON", () => {
    const { vm } = run(
      "ADD 0 10\nLOAD 0\nADD 0 20\nSTORE 1\nHALT",
      20,
    );
    const snap = vm.getSnapshot();
    expect(snap.neurons[0].potential).toBe(-40);
    expect(snap.neurons[1].potential).toBe(-60);
  });

  it("FIRE depolarizes and fires when threshold is reached", () => {
    const vm = load("FIRE 0");
    step(vm, 1);
    const snap = vm.getSnapshot();
    expect(snap.neurons[0].fired).toBe(true);
    expect(snap.neurons[0].potential).toBe(-70);
    expect(snap.axon).toBe(-40);
  });

  it("PROPAGATE delivers spikes across a synapse and can fire the target", () => {
    const vm = load("SYNAPSE from=0 to=1 weight=30 delay=0\nFIRE 0\nPROPAGATE");
    step(vm, 2);
    const snap = vm.getSnapshot();
    expect(snap.neurons[1].fired).toBe(true);
    expect(snap.neurons[1].potential).toBe(-70);
  });

  it("PROPAGATE respects synapse delay", () => {
    const vm = load("SYNAPSE from=0 to=1 weight=30 delay=1\nFIRE 0\nPROPAGATE\nPROPAGATE");
    step(vm, 3);
    const snap = vm.getSnapshot();
    expect(snap.neurons[1].fired).toBe(true);
    expect(snap.neurons[1].potential).toBe(-70);
  });

  it("DOPAMINE scales FIRE depolarization", () => {
    const { vm } = run("NEUROTRANSMITTER 0 0\nFIRE 0\nHALT", 10);
    const snap = vm.getSnapshot();
    expect(snap.neurotransmitters[0]).toBe(0);
    expect(snap.neurons[0].potential).toBe(-70);
    expect(snap.neurons[0].fired).toBe(false);
  });

  it("READ blocks without consuming input and resumes when stdin arrives", () => {
    const vm = load("READ 0\nWRITE 0\nHALT");
    vm.step();
    expect(vm.getSnapshot().blocked).toBe(true);
    vm.pushStdin("A");
    expect(vm.getSnapshot().blocked).toBe(false);
    step(vm, 3);
    const snap = vm.getSnapshot();
    expect(snap.stdout).toBe("A");
    expect(snap.halted).toBe(true);
  });
});

describe("compiler", () => {
  it("encodes opcodes and immediates as little-endian bytecode", () => {
    const vm = new BrainVM();
    const result = vm.compile("ADD 1 5\nHALT");
    expect(result.ok).toBe(true);
    expect(result.bytecode).toEqual([0x42, 1, 5, 0, 0xff]);
  });

  it("resolves labels and supports comments", () => {
    const vm = new BrainVM();
    const result = vm.compile("; comment\nSTART:\n  NOP ; inline\n  JMP START\n");
    expect(result.ok).toBe(true);
    expect(result.labels).toEqual({ START: 0 });
    expect(result.bytecode).toEqual([0x00, 0x60, 0x00, 0x00]);
  });

  it("rejects unknown mnemonics, bad arity, undefined labels and duplicate labels", () => {
    const vm = new BrainVM();
    expect(vm.compile("WAT").ok).toBe(false);
    expect(vm.compile("ADD 1").ok).toBe(false);
    expect(vm.compile("JMP MISSING").ok).toBe(false);
    expect(vm.compile("A:\nNOP\nA:\nNOP").ok).toBe(false);
  });
});
