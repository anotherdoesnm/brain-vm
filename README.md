# Brain VM

Live: <https://brain-vm.doesnmlab.xyz> (also
<https://anotherdoesnm.github.io/brain-vm/>)

A browser-based virtual machine with a brain-themed architecture: 256 neurons
(memory cells with membrane potentials), directed synapses with weights and
delays, five global neurotransmitter modulators, and its own assembly language
(BrainASM) compiled to a compact bytecode ISA.

The "brain" is a metaphor for a register machine: it is a simulator, not a
model of biological cognition. Programs are BrainASM bytecode executed by a
pure TypeScript VM, with step/run control and a live canvas visualization.

## Stack

- **Vite** — static SPA build, no server runtime.
- **React 19 + TypeScript** — UI only.
- **Tailwind CSS 4** — styling.
- **Vitest** — unit tests for the VM core.
- **`core/`** — zero-dependency TS module (ISA, compiler, VM, examples); no
  React or DOM imports, so it can be reused from a CLI or tests.

There is no backend, database, auth, or SSR. `npm run build` produces a static
`dist/` that can be served by any static host.

Deployment is automatic: every push to `main` runs tests, builds the static
site, and publishes it with GitHub Actions to GitHub Pages.

## Commands

```bash
npm install
npm run dev       # local dev server
npm test          # VM/compiler unit tests
npm run build     # type-check + static production build into dist/
npm run preview   # serve the production build locally
```

## Layout

```
core/            framework-free VM core
  isa.ts         opcodes and instruction metadata
  compiler.ts    BrainASM -> bytecode
  vm.ts          BrainVM state machine
  examples.ts    built-in demo programs
  types.ts       shared types and constants
  *.test.ts      Vitest specs
src/             React UI
  App.tsx        page layout and run-loop wiring
  components/    editor, canvas, registers, console, ...
  index.css      theme and Tailwind import
```

## BrainASM in brief

- 256 neurons, addressed `0..255`; each has potential, threshold, rest value,
  refractory counter, and a "fired this tick" flag.
- Declarative setup: `NEURON n=2 threshold=-55 rest=-70` and
  `SYNAPSE from=0 to=1 weight=30 delay=1`.
- Instructions include `FIRE`, `INHIBIT`, `PROPAGATE`, `DECAY`, `LOAD`, `STORE`,
  `ADD`, `SUB`, `MOV`, `READ`, `WRITE`, `WRITEI`, jumps (`JMP`, `JZ`, `JNZ`,
  `JF`, `JNF`), `LOOP`, `WAIT`, `RESET`, `RESETALL`, `HALT`.
- Neurotransmitters are global multipliers:
  `DOPAMINE` (FIRE depolarization), `SEROTONIN` (threshold),
  `GABA` (inhibitory weights), `GLUTAMATE` (excitatory weights),
  `ACETYLCHOLINE` (propagation delay).

Open the app and pick one of the built-in examples (Hello Brain, Echo Loop,
two-neuron AND gate, Chain Reaction, Inhibitory Oscillator, Counter), then
press **Compile & Load** and **Step** or **Run**.
