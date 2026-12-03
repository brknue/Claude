# Logic Lab

Build digital circuits from logic gates in the browser. One HTML file; open `index.html` or https://brknue.github.io/Claude/logic-lab/ on a phone, tablet or computer.

- Parts: switches, push buttons, clocks (0.5–10 Hz), lamps, a 4-bit hex display, AND, OR, NOT, NAND, NOR, XOR, XNOR, buffer and an edge-triggered D flip-flop.
- Drag from an output circle to an input circle to wire them; wires light up when they carry a 1. Feedback loops work (latches settle; circuits that never settle are reported).
- Truth table for any circuit with up to 8 switches.
- 10 challenges checked automatically: NOT/AND/XOR from NAND only, OR from NOR, half adder, full adder, multiplexer, majority vote, 2-bit comparator, 2-to-4 decoder.
- Examples: SR latch, full adder, 4-bit counter on a hex display, blinking clock.
- Pan, pinch/wheel zoom, Fit; rename switches and lamps by double-tapping.
- Save / open `.logic.json`, or copy a share link that contains the whole circuit.
- Autosaves in this browser (`localStorage` keys starting with `logiclab.`). Nothing is uploaded; no external scripts or fonts.
