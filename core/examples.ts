// Six demo BrainASM programs, shipped as selectable examples.

export interface Example {
  id: string;
  name: string;
  description: string;
  code: string;
}

export const EXAMPLES: Example[] = [
  {
    id: "hello",
    name: "Hello Brain",
    description: "Prints BRAIN to stdout using WRITEI. Demonstrates output.",
    code: `; Hello Brain
; Prints "BRAIN" to the console using WRITEI.
; 'B'=66 'R'=82 'A'=65 'I'=73 'N'=78

START:
    WRITEI 66      ; B
    WRITEI 82      ; R
    WRITEI 65      ; A
    WRITEI 73      ; I
    WRITEI 78      ; N
    HALT
`,
  },
  {
    id: "echo",
    name: "Echo Loop",
    description: "READs a char, WRITEs it back, loops forever. Demonstrates stdin/stdout.",
    code: `; Echo Loop
; Reads one character from stdin and writes it back, forever.
; Type in the console below and press Send to feed the VM.

START:
    READ 0         ; neuron 0 = next stdin char (blocks if empty)
    WRITE 0        ; echo it to stdout
    JMP START
`,
  },
  {
    id: "and",
    name: "Two-Neuron AND Gate",
    description: "Neurons 0 & 1 are inputs; neuron 2 fires only if both fired. Threshold logic.",
    code: `; Two-Neuron AND gate
; Neuron 2 fires only when BOTH inputs (0 and 1) are fired together.
; We test case A (both inputs) -> prints '1', then case B (one input) -> prints '0'.

NEURON n=2 threshold=0 rest=-70
SYNAPSE from=0 to=2 weight=35 delay=0
SYNAPSE from=1 to=2 weight=35 delay=0

START:
    ; --- case A: both inputs ---
    FIRE 0
    FIRE 1
    PROPAGATE
    ; if neuron 2 fired it reset to rest (-70); if only one input it is at -35
    ADD 2 70       ; fired -> 0 ; one input -> 35
    JZ 2 BOTH1     ; potential == 0 means AND succeeded
    WRITEI 48      ; '0'
    JMP CASE2
BOTH1:
    WRITEI 49      ; '1'

CASE2:
    RESETALL
    ; --- case B: only one input ---
    FIRE 0
    PROPAGATE
    ADD 2 70       ; one input -> 35 ; (cannot fire with one input)
    JZ 2 BOTH2
    WRITEI 48      ; '0'
    HALT
BOTH2:
    WRITEI 49      ; '1'
    HALT
`,
  },
  {
    id: "chain",
    name: "Chain Reaction",
    description: "8 neurons in a ring; one FIRE triggers a wave that propagates around.",
    code: `; Chain reaction
; 8 neurons connected in a ring by excitatory synapses.
; One FIRE triggers a wave that propagates around the ring forever.
; Press Run and watch the wave travel on the canvas.

SYNAPSE from=0 to=1 weight=60 delay=1
SYNAPSE from=1 to=2 weight=60 delay=1
SYNAPSE from=2 to=3 weight=60 delay=1
SYNAPSE from=3 to=4 weight=60 delay=1
SYNAPSE from=4 to=5 weight=60 delay=1
SYNAPSE from=5 to=6 weight=60 delay=1
SYNAPSE from=6 to=7 weight=60 delay=1
SYNAPSE from=7 to=0 weight=60 delay=1

START:
    FIRE 0         ; kick the ring
LOOP:
    PROPAGATE
    DECAY
    JMP LOOP
`,
  },
  {
    id: "oscillator",
    name: "Inhibitory Oscillator",
    description: "Excitatory chain with inhibitory feedback producing periodic firing.",
    code: `; Inhibitory oscillator
; Neuron 0 (pacemaker) -> 1 -> 2 -> 0 (inhibitory).
; The inhibitory feedback hyperpolarizes neuron 0, silencing it until
; DECAY brings its potential back above threshold -> bursts of firing.

SYNAPSE from=0 to=1 weight=50 delay=1
SYNAPSE from=1 to=2 weight=50 delay=1
SYNAPSE from=2 to=0 weight=-80 delay=1

START:
    FIRE 0
    PROPAGATE
    DECAY
    JMP START
`,
  },
  {
    id: "counter",
    name: "Catapult Counter",
    description: "Counts firings of neuron 0 using LOOP, prints the count as a digit.",
    code: `; Catapult counter
; Fires neuron 0 exactly 7 times using LOOP, then prints the count
; as a digit ('7') by adding 48 ('0') to the saved count.

NEURON n=5 threshold=1000 rest=0     ; counter (never auto-fires)
NEURON n=6 threshold=1000 rest=0     ; copy of count for printing

START:
    ADD 5 7        ; counter = 7
    MOV 5 6        ; save count into neuron 6
LOOPBACK:
    FIRE 0         ; the event we are counting
    LOOP 5 LOOPBACK ; counter-- ; if > 0 jump back
    ; neuron 6 still holds 7; print it as a digit
    ADD 6 48       ; 7 + 48 = 55 = '7'
    WRITE 6
    HALT
`,
  },
];

export const DEFAULT_EXAMPLE = EXAMPLES[0];
