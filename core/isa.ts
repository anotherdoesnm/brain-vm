// ISA: opcode constants and instruction metadata for the Brain VM.

export const OP = {
  NOP: 0x00,
  FIRE: 0x10,
  INHIBIT: 0x11,
  SET_THRESHOLD: 0x12,
  SET_REST: 0x13,
  CONNECT: 0x20,
  SETWEIGHT: 0x21,
  SEVER: 0x22,
  NEUROTRANSMITTER: 0x30,
  LOAD: 0x40,
  STORE: 0x41,
  ADD: 0x42,
  SUB: 0x43,
  MOV: 0x44,
  READ: 0x50,
  WRITE: 0x51,
  WRITEI: 0x52,
  JMP: 0x60,
  JF: 0x61,
  JNF: 0x62,
  JZ: 0x63,
  JNZ: 0x64,
  LOOP: 0x65,
  DECAY: 0x70,
  PROPAGATE: 0x71,
  WAIT: 0x72,
  RESET: 0x73,
  RESETALL: 0x74,
  HALT: 0xff,
} as const;

export type OpCode = (typeof OP)[keyof typeof OP];

// arg descriptor: how each operand is encoded
// u8  = unsigned 8-bit (neuron id, synapse id, nt index, small value)
// i16 = signed 16-bit
// u16 = unsigned 16-bit (jump address)
export type ArgKind = "u8" | "i16" | "u16";

export interface InstrMeta {
  opcode: number;
  mnemonic: string;
  args: ArgKind[];
}

// ordered by opcode
export const ISA: InstrMeta[] = [
  { opcode: 0x00, mnemonic: "NOP", args: [] },
  { opcode: 0x10, mnemonic: "FIRE", args: ["u8"] },
  { opcode: 0x11, mnemonic: "INHIBIT", args: ["u8"] },
  { opcode: 0x12, mnemonic: "SET_THRESHOLD", args: ["u8", "i16"] },
  { opcode: 0x13, mnemonic: "SET_REST", args: ["u8", "i16"] },
  { opcode: 0x20, mnemonic: "CONNECT", args: ["u8", "u8", "i16"] },
  { opcode: 0x21, mnemonic: "SETWEIGHT", args: ["u8", "i16"] },
  { opcode: 0x22, mnemonic: "SEVER", args: ["u8"] },
  { opcode: 0x30, mnemonic: "NEUROTRANSMITTER", args: ["u8", "u8"] },
  { opcode: 0x40, mnemonic: "LOAD", args: ["u8"] },
  { opcode: 0x41, mnemonic: "STORE", args: ["u8"] },
  { opcode: 0x42, mnemonic: "ADD", args: ["u8", "i16"] },
  { opcode: 0x43, mnemonic: "SUB", args: ["u8", "i16"] },
  { opcode: 0x44, mnemonic: "MOV", args: ["u8", "u8"] },
  { opcode: 0x50, mnemonic: "READ", args: ["u8"] },
  { opcode: 0x51, mnemonic: "WRITE", args: ["u8"] },
  { opcode: 0x52, mnemonic: "WRITEI", args: ["i16"] },
  { opcode: 0x60, mnemonic: "JMP", args: ["u16"] },
  { opcode: 0x61, mnemonic: "JF", args: ["u16"] },
  { opcode: 0x62, mnemonic: "JNF", args: ["u16"] },
  { opcode: 0x63, mnemonic: "JZ", args: ["u8", "u16"] },
  { opcode: 0x64, mnemonic: "JNZ", args: ["u8", "u16"] },
  { opcode: 0x65, mnemonic: "LOOP", args: ["u8", "u16"] },
  { opcode: 0x70, mnemonic: "DECAY", args: [] },
  { opcode: 0x71, mnemonic: "PROPAGATE", args: [] },
  { opcode: 0x72, mnemonic: "WAIT", args: ["u8"] },
  { opcode: 0x73, mnemonic: "RESET", args: ["u8"] },
  { opcode: 0x74, mnemonic: "RESETALL", args: [] },
  { opcode: 0xff, mnemonic: "HALT", args: [] },
];

export const MNEMONIC_TO_META: Record<string, InstrMeta> = (() => {
  const m: Record<string, InstrMeta> = {};
  for (const i of ISA) m[i.mnemonic] = i;
  return m;
})();

// size in bytes of an instruction including opcode
export function instrSize(meta: InstrMeta): number {
  let s = 1;
  for (const a of meta.args) s += a === "u8" ? 1 : 2;
  return s;
}

// Decode a single instruction at offset `ip` in bytecode. Returns parsed args + size.
export interface DecodedInstr {
  meta: InstrMeta;
  args: number[];
  size: number;
}

export function decode(bytecode: number[], ip: number): DecodedInstr | null {
  if (ip < 0 || ip >= bytecode.length) return null;
  const op = bytecode[ip];
  const meta = ISA.find((m) => m.opcode === op);
  if (!meta) return null;
  const args: number[] = [];
  let off = ip + 1;
  for (const kind of meta.args) {
    if (kind === "u8") {
      args.push(bytecode[off] & 0xff);
      off += 1;
    } else if (kind === "i16") {
      const lo = bytecode[off] & 0xff;
      const hi = bytecode[off + 1] & 0xff;
      let v = (hi << 8) | lo;
      if (v & 0x8000) v -= 0x10000;
      args.push(v);
      off += 2;
    } else {
      // u16
      const lo = bytecode[off] & 0xff;
      const hi = bytecode[off + 1] & 0xff;
      args.push(((hi << 8) | lo) & 0xffff);
      off += 2;
    }
  }
  return { meta, args, size: off - ip };
}

// Helper: arg kind labels for disassembly display
export function argLabel(meta: InstrMeta, index: number): string {
  return meta.args[index] ?? "";
}
