// BrainASM compiler: source -> bytecode + memory config.
// Pure TypeScript, no React dependency.

import { MNEMONIC_TO_META, instrSize, type InstrMeta, type ArgKind } from "./isa";
import type { CompileResult, MemoryConfig, Neuron, Synapse } from "./types";

class CompileError extends Error {
  line: number;
  constructor(line: number, msg: string) {
    super(`Line ${line + 1}: ${msg}`);
    this.line = line;
  }
}

function stripComment(line: string): string {
  // semicolon starts a comment (not inside a string; we have no strings)
  const i = line.indexOf(";");
  return i === -1 ? line : line.slice(0, i);
}

function isLabelDef(token: string): boolean {
  // an identifier followed by a colon, possibly with trailing code on the same line
  return /^[A-Za-z_][A-Za-z0-9_]*:\s*.*$/.test(token) || /^[A-Za-z_][A-Za-z0-9_]*:$/.test(token);
}

function parseNumber(raw: string, line: number): number {
  const s = raw.trim();
  if (s.length === 0) throw new CompileError(line, `empty number`);
  let str = s;
  let neg = false;
  if (str[0] === "-" || str[0] === "+") {
    neg = str[0] === "-";
    str = str.slice(1);
  }
  let v: number;
  if (/^0[xX][0-9a-fA-F]+$/.test(str)) {
    v = parseInt(str, 16);
  } else if (/^\d+$/.test(str)) {
    v = parseInt(str, 10);
  } else {
    throw new CompileError(line, `invalid number "${raw}"`);
  }
  if (Number.isNaN(v)) throw new CompileError(line, `invalid number "${raw}"`);
  return neg ? -v : v;
}

function isNumberToken(token: string): boolean {
  const s = token.trim();
  if (s.length === 0) return false;
  let str = s;
  if (str[0] === "-" || str[0] === "+") str = str.slice(1);
  return /^0[xX][0-9a-fA-F]+$/.test(str) || /^\d+$/.test(str);
}

function clampU8(v: number, line: number, what: string): number {
  if (!Number.isInteger(v) || v < 0 || v > 255)
    throw new CompileError(line, `${what} must be an unsigned byte (0..255), got ${v}`);
  return v & 0xff;
}
function clampI16(v: number, line: number, what: string): number {
  if (!Number.isInteger(v) || v < -32768 || v > 32767)
    throw new CompileError(line, `${what} must be a signed 16-bit int (-32768..32767), got ${v}`);
  return v & 0xffff;
}
function clampU16(v: number, line: number, what: string): number {
  if (!Number.isInteger(v) || v < 0 || v > 65535)
    throw new CompileError(line, `${what} must be an unsigned 16-bit int (0..65535), got ${v}`);
  return v & 0xffff;
}

interface ParsedInstr {
  meta: InstrMeta;
  argTokens: string[];
  line: number;
  offset: number;
}

// Parse key=value tokens (for NEURON / SYNAPSE declarations)
function parseKv(tokens: string[], line: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const t of tokens) {
    const eq = t.indexOf("=");
    if (eq === -1) throw new CompileError(line, `expected key=value, got "${t}"`);
    const k = t.slice(0, eq).trim();
    const v = t.slice(eq + 1).trim();
    if (k.length === 0) throw new CompileError(line, `empty key in "${t}"`);
    out[k.toLowerCase()] = v;
  }
  return out;
}

export function compile(src: string): CompileResult {
  const lines = src.split(/\r?\n/);
  const neurons: Partial<Neuron>[] = [];
  const synapses: Partial<Synapse>[] = [];
  const instrs: ParsedInstr[] = [];
  const labels: Record<string, number> = {};

  let offset = 0;

  try {
    for (let i = 0; i < lines.length; i++) {
      let line = stripComment(lines[i]).trim();
      if (line.length === 0) continue;

      // Handle leading label(s): "LABEL:" possibly followed by an instruction
      // Allow a single label prefix per line for simplicity.
      const labelMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
      if (labelMatch) {
        const name = labelMatch[1];
        if (name in labels) throw new CompileError(i, `duplicate label "${name}"`);
        labels[name] = offset;
        line = labelMatch[2].trim();
        if (line.length === 0) continue;
      }

      const tokens = line.split(/\s+/).filter((t) => t.length > 0);
      const mnemRaw = tokens[0];
      const mnem = mnemRaw.toUpperCase();
      const rest = tokens.slice(1);

      if (mnem === "NEURON") {
        const kv = parseKv(rest, i);
        if (!("n" in kv)) throw new CompileError(i, `NEURON requires n=<id>`);
        const n = parseNumber(kv.n, i);
        const neuron: Partial<Neuron> = { id: n };
        if ("threshold" in kv) neuron.threshold = parseNumber(kv.threshold, i);
        if ("rest" in kv) neuron.rest = parseNumber(kv.rest, i);
        if ("label" in kv) neuron.label = kv.label;
        neurons.push(neuron);
        continue;
      }

      if (mnem === "SYNAPSE") {
        const kv = parseKv(rest, i);
        if (!("from" in kv) || !("to" in kv))
          throw new CompileError(i, `SYNAPSE requires from= and to=`);
        const syn: Partial<Synapse> = {
          from: parseNumber(kv.from, i),
          to: parseNumber(kv.to, i),
        };
        if ("weight" in kv) syn.weight = parseNumber(kv.weight, i);
        if ("delay" in kv) syn.delay = parseNumber(kv.delay, i);
        synapses.push(syn);
        continue;
      }

      const meta = MNEMONIC_TO_META[mnem];
      if (!meta) throw new CompileError(i, `unknown mnemonic "${mnemRaw}"`);

      if (rest.length !== meta.args.length) {
        throw new CompileError(
          i,
          `${mnem} expects ${meta.args.length} argument(s), got ${rest.length}`,
        );
      }

      instrs.push({ meta, argTokens: rest, line: i, offset });
      offset += instrSize(meta);
    }

    // Pass 2: emit bytecode, resolving labels for u16 jump targets.
    const bytecode: number[] = [];
    for (const instr of instrs) {
      bytecode.push(instr.meta.opcode);
      for (let j = 0; j < instr.meta.args.length; j++) {
        const kind: ArgKind = instr.meta.args[j];
        const tok = instr.argTokens[j];
        let v: number;
        if (kind === "u16") {
          // jump target: label or number
          if (isNumberToken(tok)) {
            v = clampU16(parseNumber(tok, instr.line), instr.line, "address");
          } else {
            if (!(tok in labels))
              throw new CompileError(instr.line, `undefined label "${tok}"`);
            v = labels[tok] & 0xffff;
          }
          bytecode.push(v & 0xff, (v >> 8) & 0xff);
        } else if (kind === "u8") {
          v = clampU8(parseNumber(tok, instr.line), instr.line, "argument");
          bytecode.push(v & 0xff);
        } else {
          // i16
          v = clampI16(parseNumber(tok, instr.line), instr.line, "argument");
          bytecode.push(v & 0xff, (v >> 8) & 0xff);
        }
      }
    }

    const memConfig: MemoryConfig = { neurons, synapses };
    return { ok: true, bytecode, memConfig, labels };
  } catch (e) {
    const err = e as CompileError;
    return {
      ok: false,
      error: err.message,
      errorLine: err.line,
    };
  }
}
