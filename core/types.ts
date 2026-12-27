// Shared TypeScript types for the Brain VM.

export interface Neuron {
  id: number;
  potential: number; // mV, default -70
  threshold: number; // mV, default -55
  rest: number; // mV, default -70
  fired: boolean; // fired on the most recent tick
  refractory: number; // ticks remaining, 0 = ready
  label?: string;
}

export interface Synapse {
  from: number;
  to: number;
  weight: number; // -100..+100
  delay: number; // 0..3 ticks
}

export type NeurotransmitterIndex = 0 | 1 | 2 | 3 | 4;
// 0 = DOPAMINE, 1 = SEROTONIN, 2 = GABA, 3 = GLUTAMATE, 4 = ACETYLCHOLINE

export const NT_NAMES = ["DOPAMINE", "SEROTONIN", "GABA", "GLUTAMATE", "ACETYLCHOLINE"] as const;
export const NT_SYMBOLS = ["DOP", "SER", "GABA", "GLU", "ACH"] as const;

export interface Spike {
  id: number; // unique, for animation
  from: number;
  to: number;
  weight: number; // raw synapse weight (effective computed at delivery)
  remaining: number; // ticks until delivery
  total: number; // original delay (for animation progress)
  bornAt: number; // TICK when created (for animation)
}

// FLAGS bitfield
export const FLAG_FIRED = 0x01;
export const FLAG_HALTED = 0x02;
export const FLAG_ERROR = 0x04;

export interface VMState {
  neurons: Neuron[];
  synapses: Synapse[];
  neurotransmitters: number[]; // length 5
  axon: number; // AXON register
  ip: number; // instruction pointer (bytecode index)
  tick: number; // global clock
  flags: number;
  stdin: string; // unread input buffer
  stdout: string;
  bytecode: number[]; // current program
  activeNeuron: number | null; // most recently affected neuron
  blocked: boolean; // waiting on READ
  halted: boolean;
  error: string | null;
  spikes: Spike[]; // in-flight spikes (for visualization)
  lastInstruction: string | null; // mnemonic of last executed instruction
  lastInstructionIp: number;
}

export interface MemoryConfig {
  neurons: Partial<Neuron>[]; // declarative NEURON entries
  synapses: Partial<Synapse>[]; // declarative SYNAPSE entries
}

export interface CompileResult {
  ok: boolean;
  bytecode?: number[];
  memConfig?: MemoryConfig;
  labels?: Record<string, number>;
  error?: string;
  errorLine?: number;
}
