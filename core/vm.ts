// The Brain VM: pure TypeScript state machine. No React dependency.

import {
  OP,
  decode,
  type DecodedInstr,
} from "./isa";
import type {
  Neuron,
  Synapse,
  VMState,
  Spike,
  MemoryConfig,
  CompileResult,
} from "./types";
import { FLAG_FIRED, FLAG_HALTED, FLAG_ERROR } from "./types";
import { compile } from "./compiler";

export const NEURON_COUNT = 256;
export const DEFAULT_POTENTIAL = -70;
export const DEFAULT_THRESHOLD = -55;
export const DEFAULT_REST = -70;
export const FIRE_DEPOL = 30; // mV added by FIRE at neutral DOPAMINE
export const PROPAGATE_HOP_CAP = 8;

function makeDefaultNeurons(): Neuron[] {
  const arr: Neuron[] = [];
  for (let i = 0; i < NEURON_COUNT; i++) {
    arr.push({
      id: i,
      potential: DEFAULT_POTENTIAL,
      threshold: DEFAULT_THRESHOLD,
      rest: DEFAULT_REST,
      fired: false,
      refractory: 0,
    });
  }
  return arr;
}

export class BrainVM {
  private neurons: Neuron[] = makeDefaultNeurons();
  private synapses: Synapse[] = [];
  private nt: number[] = [50, 50, 50, 50, 50]; // DOP, SER, GABA, GLU, ACH (50 = neutral)
  private axon = 0;
  private ip = 0;
  private tick = 0;
  private flags = 0;
  private stdin = "";
  private stdout = "";
  private bytecode: number[] = [];
  private spikes: Spike[] = [];
  private activeNeuron: number | null = null;
  private blocked = false;
  private halted = false;
  private error: string | null = null;
  private lastInstruction: string | null = null;
  private lastInstructionIp = 0;

  // saved program for reset()
  private savedBytecode: number[] = [];
  private savedMemConfig: MemoryConfig = { neurons: [], synapses: [] };
  private spikeId = 0;

  // ---------- neurotransmitter effects ----------

  // weight multiplier: GLU drives excitatory, GABA drives inhibitory
  private effectiveWeight(w: number): number {
    if (w >= 0) {
      return w * (this.nt[3] / 50); // GLUTAMATE
    }
    return w * (this.nt[2] / 50); // GABA
  }

  private effectiveThreshold(n: Neuron): number {
    // SEROTONIN raises thresholds; 50 = neutral (+0), 100 = +10, 0 = -10
    return n.threshold + (this.nt[1] - 50) / 5;
  }

  private fireDepol(): number {
    // DOPAMINE scales the FIRE depolarization; 50 = normal (+30), 100 = +60, 0 = 0
    return FIRE_DEPOL * (this.nt[0] / 50);
  }

  private effectiveDelay(d: number): number {
    // ACETYLCHOLINE boosts propagation speed (reduces delay); 50 = neutral, 100 = -2, 0 = +2
    const adj = (this.nt[4] - 50) / 25;
    return Math.max(0, Math.round(d - adj));
  }

  // ---------- firing ----------

  private fireNeuron(n: Neuron) {
    n.fired = true;
    n.refractory = 3;
    this.axon = n.potential; // AXON holds the potential at fire time
    // enqueue outgoing synapses
    for (const s of this.synapses) {
      if (s.from === n.id) {
        const d = this.effectiveDelay(s.delay);
        this.spikes.push({
          id: this.spikeId++,
          from: s.from,
          to: s.to,
          weight: s.weight, // store raw; effective computed at delivery
          remaining: d,
          total: Math.max(1, d),
          bornAt: this.tick,
        });
      }
    }
    n.potential = n.rest;
    this.flags |= FLAG_FIRED;
  }

  // ---------- public API ----------

  compile(src: string): CompileResult {
    return compile(src);
  }

  loadProgram(bytecode: number[], memConfig: MemoryConfig) {
    this.savedBytecode = bytecode.slice();
    this.savedMemConfig = {
      neurons: memConfig.neurons.map((n) => ({ ...n })),
      synapses: memConfig.synapses.map((s) => ({ ...s })),
    };
    this.applyMemConfig(this.savedMemConfig);
    this.bytecode = bytecode.slice();
    this.ip = 0;
    this.tick = 0;
    this.flags = 0;
    this.axon = 0;
    this.stdin = "";
    this.stdout = "";
    this.spikes = [];
    this.activeNeuron = null;
    this.blocked = false;
    this.halted = false;
    this.error = null;
    this.lastInstruction = null;
    this.lastInstructionIp = 0;
    this.nt = [50, 50, 50, 50, 50];
  }

  private applyMemConfig(mem: MemoryConfig) {
    this.neurons = makeDefaultNeurons();
    for (const nd of mem.neurons) {
      if (nd.id == null) continue;
      const idx = nd.id & 0xff;
      const n = this.neurons[idx];
      if (nd.threshold != null) n.threshold = nd.threshold;
      if (nd.rest != null) {
        n.rest = nd.rest;
        n.potential = nd.rest; // start at rest
      }
      if (nd.label != null) n.label = nd.label;
    }
    this.synapses = [];
    for (const sd of mem.synapses) {
      if (sd.from == null || sd.to == null) continue;
      this.synapses.push({
        from: sd.from & 0xff,
        to: sd.to & 0xff,
        weight: sd.weight ?? 1,
        delay: sd.delay ?? 0,
      });
    }
  }

  reset() {
    // reset execution state, keep program & memConfig, clear stdout, keep stdin
    this.applyMemConfig(this.savedMemConfig);
    this.bytecode = this.savedBytecode.slice();
    this.ip = 0;
    this.tick = 0;
    this.flags = 0;
    this.axon = 0;
    this.stdout = "";
    this.spikes = [];
    this.activeNeuron = null;
    this.blocked = false;
    this.halted = false;
    this.error = null;
    this.lastInstruction = null;
    this.lastInstructionIp = 0;
    this.nt = [50, 50, 50, 50, 50];
  }

  pushStdin(s: string) {
    this.stdin += s;
    this.blocked = false;
  }

  clearStdin() {
    this.stdin = "";
  }

  setSpeed(_hz: number) {
    // handled by the page's run loop; kept for API symmetry
  }

  getSnapshot(): VMState {
    return {
      neurons: this.neurons.map((n) => ({ ...n })),
      synapses: this.synapses.map((s) => ({ ...s })),
      neurotransmitters: this.nt.slice(),
      axon: this.axon,
      ip: this.ip,
      tick: this.tick,
      flags: this.flags,
      stdin: this.stdin,
      stdout: this.stdout,
      bytecode: this.bytecode.slice(),
      activeNeuron: this.activeNeuron,
      blocked: this.blocked,
      halted: this.halted,
      error: this.error,
      spikes: this.spikes.map((s) => ({ ...s })),
      lastInstruction: this.lastInstruction,
      lastInstructionIp: this.lastInstructionIp,
    };
  }

  // ---------- step ----------

  step(): void {
    if (this.halted) return;
    // clear "fired this tick" glow at the start of each step
    for (const n of this.neurons) n.fired = false;
    this.flags &= ~FLAG_FIRED;

    if (this.ip < 0 || this.ip >= this.bytecode.length) {
      this.flags |= FLAG_ERROR | FLAG_HALTED;
      this.halted = true;
      this.error = `IP out of range (${this.ip})`;
      return;
    }

    const decoded: DecodedInstr | null = decode(this.bytecode, this.ip);
    if (!decoded) {
      this.flags |= FLAG_ERROR | FLAG_HALTED;
      this.halted = true;
      this.error = `bad opcode 0x${this.bytecode[this.ip].toString(16)} at ${this.ip}`;
      return;
    }

    const { meta, args, size } = decoded;
    this.lastInstructionIp = this.ip;
    this.lastInstruction = meta.mnemonic;
    const op = meta.opcode;
    const nextIp = this.ip + size;

    try {
      switch (op) {
        case OP.NOP:
          break;
        case OP.FIRE: {
          const n = this.neuron(args[0]);
          if (n) {
            n.potential += this.fireDepol();
            if (n.potential >= this.effectiveThreshold(n) && n.refractory === 0) {
              this.fireNeuron(n);
            }
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.INHIBIT: {
          const n = this.neuron(args[0]);
          if (n) {
            n.potential -= FIRE_DEPOL;
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.SET_THRESHOLD: {
          const n = this.neuron(args[0]);
          if (n) {
            n.threshold = args[1];
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.SET_REST: {
          const n = this.neuron(args[0]);
          if (n) {
            n.rest = args[1];
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.CONNECT: {
          this.synapses.push({
            from: args[0] & 0xff,
            to: args[1] & 0xff,
            weight: args[2],
            delay: 0,
          });
          this.activeNeuron = args[0] & 0xff;
          break;
        }
        case OP.SETWEIGHT: {
          const s = this.synapses[args[0]];
          if (s) s.weight = args[1];
          break;
        }
        case OP.SEVER: {
          if (args[0] < this.synapses.length) {
            this.synapses.splice(args[0], 1);
          }
          break;
        }
        case OP.NEUROTRANSMITTER: {
          const t = args[0];
          if (t >= 0 && t < 5) this.nt[t] = Math.max(0, Math.min(100, args[1]));
          break;
        }
        case OP.LOAD: {
          const n = this.neuron(args[0]);
          if (n) {
            this.axon = n.potential;
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.STORE: {
          const n = this.neuron(args[0]);
          if (n) {
            n.potential = this.axon;
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.ADD: {
          const n = this.neuron(args[0]);
          if (n) {
            n.potential += args[1];
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.SUB: {
          const n = this.neuron(args[0]);
          if (n) {
            n.potential -= args[1];
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.MOV: {
          const a = this.neuron(args[0]);
          const b = this.neuron(args[1]);
          if (a && b) {
            b.potential = a.potential;
            this.activeNeuron = b.id;
          }
          break;
        }
        case OP.READ: {
          if (this.stdin.length === 0) {
            this.blocked = true;
            // do not advance IP; do not increment tick
            return;
          }
          this.blocked = false;
          const code = this.stdin.charCodeAt(0);
          this.stdin = this.stdin.slice(1);
          const n = this.neuron(args[0]);
          if (n) {
            n.potential = code;
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.WRITE: {
          const n = this.neuron(args[0]);
          if (n) {
            this.stdout += String.fromCharCode(n.potential & 0xff);
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.WRITEI: {
          this.stdout += String.fromCharCode(args[0] & 0xff);
          break;
        }
        case OP.JMP: {
          this.ip = args[0] & 0xffff;
          this.tick++;
          return; // IP set directly
        }
        case OP.JF: {
          if (this.flags & FLAG_FIRED) {
            this.ip = args[0] & 0xffff;
            this.flags &= ~FLAG_FIRED;
            this.tick++;
            return;
          }
          break;
        }
        case OP.JNF: {
          if (!(this.flags & FLAG_FIRED)) {
            this.ip = args[0] & 0xffff;
            this.tick++;
            return;
          } else {
            this.flags &= ~FLAG_FIRED;
          }
          break;
        }
        case OP.JZ: {
          const n = this.neuron(args[0]);
          if (n && n.potential === 0) {
            this.ip = args[1] & 0xffff;
            this.tick++;
            return;
          }
          break;
        }
        case OP.JNZ: {
          const n = this.neuron(args[0]);
          if (n && n.potential !== 0) {
            this.ip = args[1] & 0xffff;
            this.tick++;
            return;
          }
          break;
        }
        case OP.LOOP: {
          const n = this.neuron(args[0]);
          if (n) {
            n.potential--;
            if (n.potential > 0) {
              this.ip = args[1] & 0xffff;
              this.tick++;
              return;
            }
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.DECAY: {
          for (const n of this.neurons) {
            n.potential += 0.1 * (n.rest - n.potential);
            if (n.refractory > 0) n.refractory--;
          }
          break;
        }
        case OP.PROPAGATE: {
          this.doPropagate();
          break;
        }
        case OP.WAIT: {
          this.tick += args[0];
          break;
        }
        case OP.RESET: {
          const n = this.neuron(args[0]);
          if (n) {
            n.potential = n.rest;
            n.fired = false;
            n.refractory = 0;
            this.activeNeuron = n.id;
          }
          break;
        }
        case OP.RESETALL: {
          for (const n of this.neurons) {
            n.potential = n.rest;
            n.fired = false;
            n.refractory = 0;
          }
          break;
        }
        case OP.HALT: {
          this.flags |= FLAG_HALTED;
          this.halted = true;
          this.tick++;
          return;
        }
        default: {
          this.flags |= FLAG_ERROR | FLAG_HALTED;
          this.halted = true;
          this.error = `unimplemented opcode 0x${op.toString(16)}`;
          return;
        }
      }
    } catch (e) {
      this.flags |= FLAG_ERROR | FLAG_HALTED;
      this.halted = true;
      this.error = (e as Error).message;
      return;
    }

    this.ip = nextIp;
    this.tick++;
  }

  private neuron(id: number): Neuron | null {
    if (id < 0 || id >= NEURON_COUNT) return null;
    return this.neurons[id];
  }

  private doPropagate() {
    let hops = 0;
    // iterate: deliver due spikes, fire crossed targets, enqueue new spikes
    for (;;) {
      const due = this.spikes.filter((s) => s.remaining <= 0);
      if (due.length === 0 || hops >= PROPAGATE_HOP_CAP) break;
      // remove due from queue
      this.spikes = this.spikes.filter((s) => s.remaining > 0);

      // apply weights
      for (const s of due) {
        const target = this.neuron(s.to);
        if (!target) continue;
        target.potential += this.effectiveWeight(s.weight);
      }

      // fire crossed targets (respecting refractory)
      let firedAny = false;
      for (const s of due) {
        const target = this.neuron(s.to);
        if (!target) continue;
        if (target.refractory === 0 && target.potential >= this.effectiveThreshold(target)) {
          this.fireNeuron(target);
          firedAny = true;
        }
      }
      if (!firedAny) break;
      hops++;
    }

    // tick remaining in-flight spikes (advance their delay)
    for (const s of this.spikes) {
      if (s.remaining > 0) s.remaining -= 1;
    }
  }
}
