/* Spark Lab — lessons, part 1: basics, resistors, diodes & LEDs, capacitors, coils, switches.
 * Each lesson: id, t (title), s (summary), body (paragraphs, simple HTML), maths, tasks, circuit (spec for SL.build).
 * Task: t (text), c (check q => bool), h (hint), do (what a learner would do — used by the self-test only).
 */
(function () {
  'use strict';
  const SL = window.SL;
  const CH = SL.CHAPTERS = SL.CHAPTERS || [], LS = SL.LESSONS = SL.LESSONS || [];
  let cur = null;
  function ch(id, t, s) { cur = { id, t, s, lessons: [] }; CH.push(cur); }
  function les(o) { o.ch = cur.id; cur.lessons.push(o.id); LS.push(o); }
  SL.les = les; SL.chap = ch;

  // A loop: source standing on the left (+ at the top), parts along the top, then down the right side, back along the bottom.
  function loop(src, items, extra) {
    const parts = [[src[0], src[1], -10, 0, 3, src[2] || {}]];
    const wires = [];
    items.forEach((it, i) => {
      if (i < 3) parts.push([it[0], it[1], -5 + i * 6, -6, 0, it[2] || {}]);
      else parts.push([it[0], it[1], 12, -2 + (i - 3) * 6, 1, it[2] || {}]);
    });
    const pin = (it, k) => it[1] + '.' + (it[3 + k] || ['1', '2'][k]);
    wires.push([src[1] + '.+', pin(items[0], 0)]);
    for (let i = 1; i < items.length; i++) wires.push([pin(items[i - 1], 1), pin(items[i], 0)]);
    wires.push([pin(items[items.length - 1], 1), src[1] + '.−']);
    if (extra) { parts.push(...(extra.parts || [])); wires.push(...(extra.wires || [])); }
    return { parts, wires };
  }
  SL.loop = loop;
  const LED = (n, color) => ['led', n, { color: color || 'red' }, 'A', 'K'];
  const R = (n, r) => ['resistor', n, { r }];
  const B9 = ['battery9', 'B1'];
  const set = (n, k, v) => q => q.set(n, k, v);

  /* ============================== 1. BASICS ============================== */
  ch('basics', 'Basics', 'What electricity is, loops, volts, amps and ohms, series and parallel, measuring.');

  les({ id: 'basics-loop', t: 'A complete loop', s: 'Electricity only flows round a closed loop.',
    body: ['Electricity is a flow of tiny charged particles — electrons — through a material. A battery is like a pump: it pushes them out of one end and pulls them back in at the other.',
      'Current can only flow if there is a <b>complete loop</b>: out of the battery’s <b>+</b>, through the bulb, and back into its <b>−</b>. Open the loop anywhere and everything stops at once — that is all a switch does.',
      '<span class="tip">The moving yellow dots show the current. By tradition we draw current flowing from + to −, even though the electrons actually move the other way.</span>'],
    maths: ['There is nothing to calculate yet. Just remember: <b>no loop, no current</b>.'],
    tasks: [{ t: 'Tap the switch to close the loop.', c: q => q.lit('LP1'), do: set('S1', 'on', true) },
      { t: 'Open the switch again: the bulb goes out.', c: q => q.done(0) && !q.lit('LP1'), do: set('S1', 'on', false) }],
    circuit: loop(B9, [['switch', 'S1'], ['lamp', 'LP1', { v: 9, w: 0.5 }]]) });

  les({ id: 'basics-materials', t: 'Conductors & insulators', s: 'Metals let current through easily; plastic, wood and glass do not.',
    body: ['Some materials have electrons that are free to move: they are <b>conductors</b>. All metals are good conductors, which is why wires are made of copper.',
      'In <b>insulators</b> like plastic, glass, rubber and dry wood the electrons are held tight. Wires are coated in plastic so the current cannot leak out — or into you.',
      'In between are poor conductors such as graphite (pencil lead), salty water and skin. Your body conducts badly, but enough to be dangerous at mains voltage.'],
    maths: ['Copper: about 0.01 Ω for a short piece. Plastic: more than 10 000 000 000 000 Ω.'],
    tasks: [{ t: 'Tap the sample to try different materials. Find one that does NOT light the LED.', c: q => !q.lit('LED1') && q.t > 0.1, do: set('M1', 'mat', 'plastic') },
      { t: 'Find a poor conductor that still makes the LED glow a little (try graphite).', c: q => ['graphite'].includes(q.prop('M1', 'mat')) && q.lit('LED1'), do: set('M1', 'mat', 'graphite') },
      { t: 'Finish with a metal so the LED is bright again.', c: q => ['copper', 'aluminium', 'steel'].includes(q.prop('M1', 'mat')) && q.done(1), do: set('M1', 'mat', 'copper') }],
    circuit: loop(B9, [['material', 'M1', { mat: 'copper' }], R('R1', 470), LED('LED1', 'green')]) });

  les({ id: 'basics-volts', t: 'Voltage: the push', s: 'Voltage is the push that drives current round the loop.',
    body: ['Think of a water pump pushing water round a pipe. The <b>voltage</b> is how hard the pump pushes. It is measured in volts (V).',
      'One AA cell pushes with 1.5 V. A 9 V battery pushes six times as hard. More push means more current through the same bulb, so it glows brighter.',
      'A <b>voltmeter</b> measures voltage between two points: put its leads <b>across</b> the part you are interested in.'],
    maths: ['Voltage is always <i>between</i> two points, like a height difference. “The top of the battery is 6 V above the bottom.”'],
    tasks: [{ t: 'Change the battery pack to 2 cells (3 V). Watch the meter and the bulb.', c: q => q.prop('B1', 'cells') === 2, do: set('B1', 'cells', 2) },
      { t: 'Now use 6 cells (9 V). Is the bulb brighter?', c: q => q.prop('B1', 'cells') === 6 && q.read('V1') > 8.5, do: set('B1', 'cells', 6) }],
    circuit: loop(['batpack', 'B1', { cells: 4 }], [['switch', 'S1', { on: true }], ['lamp', 'LP1', { v: 6, w: 0.5 }]], { parts: [['voltmeter', 'V1', -15, 0, 3]], wires: [['V1.+', 'B1.+', 'v'], ['V1.−', 'B1.−', 'v']] }) });

  les({ id: 'basics-amps', t: 'Current: the flow', s: 'Current is how much charge flows each second, measured in amps.',
    body: ['Current is how much electric charge passes a point each second — like litres of water per second in a pipe. It is measured in <b>amps</b> (A). Small currents are in milliamps: 1 mA = 0.001 A.',
      'An <b>ammeter</b> measures current. The current has to flow <b>through</b> it, so you put it <i>in</i> the loop, like a water meter in a pipe.',
      'In a single loop the current is the same everywhere: none is used up on the way. What the bulb uses is energy, not current.'],
    maths: ['1 A = 1000 mA. An LED likes about 10–20 mA; a phone charger gives 1–3 A.'],
    tasks: [{ t: 'Switch on and read the current.', c: q => q.read('A1') > 0.01, do: set('S1', 'on', true) },
      { t: 'Use a smaller resistor (try 220 Ω): the current goes up.', c: q => q.prop('R1', 'r') < 470 && q.read('A1') > 0.025, do: set('R1', 'r', 220) }],
    circuit: loop(B9, [['switch', 'S1'], R('R1', 470), ['ammeter', 'A1', {}, '+', '−']]) });

  les({ id: 'basics-ohm', t: 'Resistance & Ohm’s law', s: 'More resistance, less current: I = V ÷ R.',
    body: ['Resistance is how hard it is for current to get through something. It is measured in ohms (Ω). A thin pipe resists water; a resistor resists current.',
      'The three are linked by <b>Ohm’s law</b>: the current equals the voltage divided by the resistance. Double the voltage and the current doubles; double the resistance and it halves.',
      'This one rule lets you work out almost everything in simple circuits.'],
    maths: ['<div class="formula">I = V ÷ R    V = I × R    R = V ÷ I</div>', '9 V across 1 kΩ: I = 9 ÷ 1000 = 0.009 A = 9 mA.'],
    tasks: [{ t: 'Set the resistor to 1 kΩ. Check the meter shows about 9 mA (9 V ÷ 1000 Ω).', c: q => Math.abs(q.prop('R1', 'r') - 1000) < 1 && Math.abs(q.read('A1') - 0.009) < 0.0006, do: set('R1', 'r', 1000) },
      { t: 'Set it to 4.7 kΩ. The current should drop to about 1.9 mA.', c: q => Math.abs(q.prop('R1', 'r') - 4700) < 1, do: set('R1', 'r', 4700) }],
    circuit: loop(B9, [R('R1', 2200), ['ammeter', 'A1', {}, '+', '−']]) });

  les({ id: 'basics-series', t: 'Bulbs in series', s: 'One after another: they share the voltage and all go out together.',
    body: ['In a <b>series</b> circuit the parts are in one line, so the same current flows through each in turn.',
      'Two identical bulbs in series each get half of the battery’s voltage, so both glow dimmer than one bulb alone. Unscrew one and the loop is broken: both go out — like old Christmas lights.'],
    maths: ['Resistances in series add up: R = R1 + R2. The voltage splits in proportion.'],
    tasks: [{ t: 'Switch on. Both bulbs glow, but not brightly.', c: q => q.lit('LP1') && q.lit('LP2'), do: set('S1', 'on', true) },
      { t: 'Press the button to bypass bulb 2: what happens to bulb 1?', c: q => q.prop('SW1', 'pressed') && q.brightness('LP1') > 0.8, do: set('SW1', 'pressed', true) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['switch', 'S1', -5, -6, 0, {}], ['lamp', 'LP1', 1, -6, 0, { v: 9, w: 0.5 }], ['lamp', 'LP2', 7, -6, 0, { v: 9, w: 0.5 }], ['button', 'SW1', 7, -11, 0]],
      wires: [['B1.+', 'S1.1'], ['S1.2', 'LP1.1'], ['LP1.2', 'LP2.1'], ['LP2.2', 'B1.−', [[9, 3], [-10, 3]]], ['LP2.1', 'SW1.1', 'v'], ['LP2.2', 'SW1.2', 'v']] } });

  les({ id: 'basics-parallel', t: 'Bulbs in parallel', s: 'Side by side: each gets the full voltage and works on its own.',
    body: ['In a <b>parallel</b> circuit each part has its own path from + to −. Every bulb gets the full battery voltage, so each glows as brightly as if it were alone.',
      'Switch one off and the others carry on. That is how the lights in your home are wired. The catch: the battery has to supply the current for all of them, so it runs down faster.'],
    maths: ['Total current = I1 + I2. For two equal bulbs it doubles.'],
    tasks: [{ t: 'Turn on both switches. Read the total current.', c: q => q.prop('S1', 'on') && q.prop('S2', 'on') && q.read('A1') > 0.09, do: q => { q.set('S1', 'on', true); q.set('S2', 'on', true); } },
      { t: 'Turn one off: the other stays just as bright, and the current halves.', c: q => q.done(0) && (q.prop('S1', 'on') !== q.prop('S2', 'on')), do: set('S2', 'on', false) }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['ammeter', 'A1', -7, -9, 0], ['switch', 'S1', 0, -6, 0], ['lamp', 'LP1', 6, -6, 0, { v: 9, w: 0.5 }], ['switch', 'S2', 0, 0, 0], ['lamp', 'LP2', 6, 0, 0, { v: 9, w: 0.5 }]],
      wires: [['B1.+', 'A1.+', [[-12, -10], [-6, -10]]], ['A1.−', 'S1.1', [[-8, -6]]], ['S1.1', 'S2.1', 'v'], ['S1.2', 'LP1.1'], ['S2.2', 'LP2.1'], ['LP1.2', 'LP2.2', 'v'], ['LP2.2', 'B1.−', [[8, 4], [-12, 4]]]] } });

  les({ id: 'basics-short', t: 'Short circuits', s: 'A wire straight across the battery: huge current, nothing useful.',
    body: ['A <b>short circuit</b> is a path with almost no resistance from + to −. The current is limited only by the battery itself, so it becomes enormous.',
      'The bulb is bypassed and goes out, while the battery and wires get hot. Real batteries can leak, burst or start fires. Fuses exist to stop exactly this.'],
    maths: ['9 V battery, internal resistance 1.5 Ω: I = 9 ÷ 1.5 = 6 A — over 100 times what the bulb takes.'],
    tasks: [{ t: 'Press and hold the button to short the battery. See the warning.', c: q => q.warn('short'), do: set('SW1', 'pressed', true) },
      { t: 'Let go. Everything is normal again (here, at least).', c: q => q.done(0) && !q.prop('SW1', 'pressed') && q.lit('LP1'), do: set('SW1', 'pressed', false) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['lamp', 'LP1', 0, -6, 0, { v: 9, w: 0.5 }], ['button', 'SW1', -4, 0, 1]],
      wires: [['B1.+', 'LP1.1', [[-10, -6]]], ['LP1.2', 'B1.−', [[4, 4], [-10, 4]]], ['SW1.1', '@-4,-6', 'v'], ['SW1.2', '@-4,4', 'v']] } });

  les({ id: 'basics-cells', t: 'Batteries in series & parallel', s: 'In series the volts add; in parallel they last longer.',
    body: ['Stack cells end to end — + of one to − of the next — and their voltages add: two 1.5 V cells give 3 V. That is how a 9 V battery is made inside.',
      'Cells side by side (+ to +, − to −) still give 1.5 V, but can supply current for longer.',
      'Put one cell in backwards in a series stack and it cancels another one out.'],
    maths: ['Series: V = V1 + V2. Parallel: V stays the same, capacity adds.'],
    tasks: [{ t: 'With both cells in series, check the voltmeter shows 3 V.', c: q => q.read('V1') > 2.8, do: () => {} },
      { t: 'Flip cell B2 (select it and press Flip, or F). The voltage drops to about 0.', c: q => Math.abs(q.read('V1')) < 0.3, do: q => q.flip('B2') }],
    circuit: { parts: [['cell', 'B1', -6, -6, 0], ['cell', 'B2', 0, -6, 0], ['voltmeter', 'V1', -3, 2, 0], ['lamp', 'LP1', 6, -2, 1, { v: 3, w: 0.3 }]],
      wires: [['B1.+', 'B2.−'], ['B1.−', 'V1.−', [[-8, 4], [-4, 4]]], ['B2.+', 'V1.+', [[2, 0], [-2, 0], [-2, 4]]], ['B2.+', 'LP1.1', [[6, -6]]], ['LP1.2', '@6,6', 'v'], ['@6,6', '@-8,6'], ['@-8,6', '@-8,4']] } });

  les({ id: 'basics-acdc', t: 'AC and DC', s: 'Batteries give direct current; the mains swaps direction 50 times a second.',
    body: ['A battery gives <b>DC</b>, direct current: it always flows the same way.',
      'The mains in your wall gives <b>AC</b>, alternating current: the push swings forwards and backwards, 50 times a second in Europe (60 in America). AC is easy to step up and down with transformers, which is why it is used for power lines.',
      'Here the AC is slowed down to 1 swing per second so you can see it. Each LED only lets current through one way, so they take turns.'],
    maths: ['Frequency f = swings per second, in hertz (Hz). Period T = 1 ÷ f.'],
    tasks: [{ t: 'Watch the two LEDs take turns. Wait until both have lit.', c: q => q.ever('LED1') && q.ever('LED2'), do: () => {} },
      { t: 'Speed it up to 50 Hz: they look on all the time, flickering too fast to see.', c: q => q.prop('AC1', 'f') >= 25, do: set('AC1', 'f', 50) }],
    circuit: SL.INFO.acsource.demo() });

  les({ id: 'basics-power', t: 'Power: watts', s: 'Power is how fast energy is used: P = V × I.',
    body: ['Volts tell you the push and amps the flow; multiply them and you get <b>power</b>, in watts (W): how much energy is turned into light, heat or motion every second.',
      'A bulb rated 6 V 0.5 W glows normally on 6 V. Give it less and it glows dimly; give it much more and the filament melts.'],
    maths: ['<div class="formula">P = V × I = I² × R = V² ÷ R</div>', '6 V × 0.083 A = 0.5 W. Energy (in joules) = power × time.'],
    tasks: [{ t: 'Set the supply to 6 V: the bulb glows at full brightness.', c: q => Math.abs(q.prop('B1', 'v') - 6) < 0.3, do: set('B1', 'v', 6) },
      { t: 'Turn the supply up to burn the 6 V bulb (over 10 V).', c: q => q.broken('LP1'), do: set('B1', 'v', 14) }],
    circuit: loop(['dcsupply', 'B1', { v: 3 }], [['ammeter', 'A1', {}, '+', '−'], ['lamp', 'LP1', { v: 6, w: 0.5 }]]) });

  les({ id: 'basics-meter', t: 'Using a multimeter', s: 'Volts across, amps through, ohms with the power off.',
    body: ['A multimeter is three meters in one. Black probe in COM, red probe in V/Ω/A, then turn the dial.',
      '<b>Volts:</b> touch the probes across a part while the circuit is on. <b>Amps:</b> break the loop and let the current pass through the meter. <b>Ohms:</b> measure a part with no power on it — the meter sends its own tiny current.',
      'Measuring amps across a battery is a short circuit through the meter. Real meters have a fuse for that.'],
    maths: ['Here the meter is across the resistor. Ohm’s law tells you what to expect.'],
    tasks: [{ t: 'With the dial on V, read the voltage across R1.', c: q => q.prop('DMM1', 'mode') === 'V' && q.read('DMM1') > 3, do: set('DMM1', 'mode', 'V') },
      { t: 'Switch the circuit off and measure R1 in Ω mode (tap the meter to turn the dial).', c: q => q.prop('DMM1', 'mode') === 'Ω' && !q.prop('S1', 'on') && Math.abs(q.read('DMM1') - 1000) < 60, do: q => { q.set('S1', 'on', false); q.set('DMM1', 'mode', 'Ω'); } }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['switch', 'S1', -5, -6, 0, { on: true }], ['resistor', 'R1', 1, -6, 0, { r: 1000 }], ['led', 'LED1', 7, -6, 0], ['multimeter', 'DMM1', 1, 2, 0]],
      wires: [['B1.+', 'S1.1'], ['S1.2', 'R1.1'], ['R1.2', 'LED1.A'], ['LED1.K', 'B1.−', [[9, 8], [-10, 8]]], ['DMM1.COM', 'R1.2', [[0, 6], [-2, 6], [-2, -3], [3, -3]]], ['DMM1.VΩA', 'R1.1', [[2, 7], [-3, 7], [-3, -6]]]] } });

  les({ id: 'basics-breadboard', t: 'Using a breadboard', s: 'Holes in a column of five are joined underneath.',
    body: ['A breadboard lets you build without soldering. Under each column of five holes (a–e, and f–j) is one metal strip, so anything plugged into the same column is connected.',
      'The long rows along the edges, marked + and −, are the power rails. Here the battery feeds the rails, and the resistor and LED bridge columns.',
      'Drag a part so its legs land on holes and it connects by itself. Wires can go hole to hole.'],
    maths: ['Same strip = same wire. Different strips = not connected unless something bridges them.'],
    tasks: [{ t: 'The LED is lit. Drag the LED one column to the right so its leg leaves the resistor’s strip.', c: q => q.done(-1) || (!q.lit('LED1') && q.t > 0.2), do: q => q.move('LED1', 1, 0) },
      { t: 'Move it back (or add a wire) so the LED lights again.', c: q => q.done(0) && q.lit('LED1'), do: q => q.move('LED1', -1, 0) }],
    circuit: { parts: [['breadboard', 'BB1', 0, 0, 0], ['battery9', 'B1', -6, 4, 3], ['resistor', 'R1', 6, 2, 0, { r: 470 }], ['led', 'LED1', 10, 3, 0]],
      wires: [['B1.+', '@2,-4', [[-6, -4]]], ['B1.−', '@2,-3', [[-6, 8], [-3, 8], [-3, -3]]], ['@3,-4', '@4,1', [[4, -4]], 'red'], ['@12,-3', '@12,0', null, 'black']] } });

  les({ id: 'basics-kirchhoff', t: 'Kirchhoff’s two rules', s: 'Currents into a point equal currents out; voltages round a loop add to zero.',
    body: ['<b>Current rule:</b> what flows into a junction flows out. Current is never lost or made on the way, so the two branch currents add up to the total.',
      '<b>Voltage rule:</b> go round any loop and the rises (batteries) equal the drops (parts). Here the 9 V splits between R1 and the parallel pair.',
      'These two rules plus Ohm’s law solve any circuit — they are exactly what Spark Lab’s simulator does, thousands of times a second.'],
    maths: ['<div class="formula">I(total) = I1 + I2\nV(battery) = V(R1) + V(R2)</div>'],
    tasks: [{ t: 'Check that A1 = A2 + A3 (within a little rounding).', c: q => Math.abs(q.read('A1') - q.read('A2') - q.read('A3')) < 0.0003 && q.read('A1') > 0.001, do: () => {} },
      { t: 'Change R3 to 1 kΩ and check the rule still holds.', c: q => q.prop('R3', 'r') === 1000 && Math.abs(q.read('A1') - q.read('A2') - q.read('A3')) < 0.0003, do: set('R3', 'r', 1000) }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['ammeter', 'A1', -8, -9, 0], ['resistor', 'R1', -2, -6, 0, { r: 1000 }], ['ammeter', 'A2', 4, -9, 0], ['resistor', 'R2', 10, -6, 0, { r: 2200 }], ['ammeter', 'A3', 4, -1, 0], ['resistor', 'R3', 10, 2, 0, { r: 3300 }]],
      wires: [['B1.+', 'A1.+', [[-12, -10], [-7, -10]]], ['A1.−', 'R1.1', [[-9, -6]]], ['R1.2', 'A2.+', [[1, -6], [1, -12], [5, -12], [5, -7]]], ['A2.−', 'R2.1', [[3, -6]]], ['R1.2', 'A3.+', [[0, -2], [6, -2], [6, 1], [5, 1]]], ['A3.−', 'R3.1', [[3, 2]]], ['R2.2', 'R3.2', 'v'], ['R3.2', 'B1.−', [[12, 6], [-12, 6]]]] } });

  /* ============================== 2. RESISTORS ============================== */
  ch('resistors', 'Resistors', 'Colour codes, series and parallel, dividers, potentiometers, power.');

  les({ id: 'res-how', t: 'How a resistor works', s: 'A resistor limits current — and turns the energy into heat.',
    body: ['A resistor is a thin film of carbon or metal on a ceramic rod. The film is cut into a long thin spiral, which makes it hard for current to pass.',
      'Resistors protect parts (like LEDs) from too much current, set how much current flows into a transistor, and divide voltages.',
      'They have no polarity: either way round works.'],
    maths: ['<div class="formula">I = V ÷ R</div>With 9 V and 470 Ω: about 15 mA through this LED loop (minus the LED’s 2 V: (9 − 2) ÷ 470 ≈ 15 mA).'],
    tasks: [{ t: 'Make the LED dimmer by choosing a bigger resistor (10 kΩ or more).', c: q => q.prop('R1', 'r') >= 10000 && q.lit('LED1'), do: set('R1', 'r', 10000) },
      { t: 'Make it bright again with 330 Ω.', c: q => Math.abs(q.prop('R1', 'r') - 330) < 1 && q.brightness('LED1') > 0.8, do: set('R1', 'r', 330) }],
    circuit: loop(B9, [R('R1', 1000), LED('LED1')]) });

  les({ id: 'res-colour', t: 'Read the colour code', s: 'Two digits, then a multiplier, then the tolerance.',
    body: ['Resistors are too small for printed numbers, so their value is painted on in coloured bands. Read from the end with the bands closest to it:',
      '<b>Band 1</b> and <b>band 2</b> are digits, <b>band 3</b> is the number of zeros, and a gold band at the far end means ±5 %.',
      'Colours: black 0, brown 1, red 2, orange 3, yellow 4, green 5, blue 6, violet 7, grey 8, white 9. A memory trick: “<b>B</b>lack <b>B</b>ears <b>R</b>arely <b>O</b>ffer <b>Y</b>ellow <b>G</b>umdrops <b>B</b>ut <b>V</b>ery <b>G</b>ood <b>W</b>afers”.'],
    maths: ['Yellow-violet-red = 4, 7, two zeros = 4700 Ω = 4.7 kΩ. Brown-black-orange = 10 000 Ω = 10 kΩ.'],
    tasks: [{ t: 'Set R1 to brown-black-red (look at the bands as you type values).', c: q => Math.abs(q.prop('R1', 'r') - 1000) < 1, do: set('R1', 'r', 1000) },
      { t: 'Now make it red-red-brown.', c: q => Math.abs(q.prop('R1', 'r') - 220) < 1, do: set('R1', 'r', 220) },
      { t: 'Finally orange-orange-orange.', c: q => Math.abs(q.prop('R1', 'r') - 33000) < 1, do: set('R1', 'r', 33000) }],
    circuit: loop(B9, [R('R1', 4700), LED('LED1', 'yellow')]) });

  les({ id: 'res-series', t: 'Resistors in series', s: 'One after another, their resistances add.',
    body: ['Resistors in a row force the current through each one in turn, so the total resistance is the sum.',
      'The voltage splits between them in proportion to their values: the bigger one gets the bigger share.'],
    maths: ['<div class="formula">R = R1 + R2 + …</div>1 kΩ + 2.2 kΩ = 3.2 kΩ, so I = 9 ÷ 3200 ≈ 2.8 mA.'],
    tasks: [{ t: 'Check the ammeter: about 2.8 mA.', c: q => Math.abs(q.read('A1') - 0.0028) < 0.0002, do: () => {} },
      { t: 'Make R2 equal to R1 (1 kΩ): now the voltage splits half and half (4.5 V on V1).', c: q => Math.abs(q.prop('R2', 'r') - 1000) < 1 && Math.abs(q.read('V1') - 4.5) < 0.1, do: set('R2', 'r', 1000) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['resistor', 'R1', -5, -6, 0, { r: 1000 }], ['resistor', 'R2', 1, -6, 0, { r: 2200 }], ['ammeter', 'A1', 0, 0, 0], ['voltmeter', 'V1', 1, -10, 2]],
      wires: [['B1.+', 'R1.1', [[-10, -6]]], ['R1.2', 'R2.1'], ['R2.2', 'A1.+', [[3, 2]]], ['A1.−', 'B1.−'], ['V1.+', 'R2.1', [[-1, -12]]], ['V1.−', 'R2.2', [[3, -12]]]] } });

  les({ id: 'res-parallel', t: 'Resistors in parallel', s: 'Side by side they give the current more paths: less total resistance.',
    body: ['Two resistors side by side give the current two paths, so more current flows in total: the combined resistance is <i>less</i> than either one.',
      'Two equal resistors in parallel make exactly half the resistance.'],
    maths: ['<div class="formula">1/R = 1/R1 + 1/R2      or for two:  R = R1 × R2 ÷ (R1 + R2)</div>1 kΩ ∥ 1 kΩ = 500 Ω.'],
    tasks: [{ t: 'Close S1 to add the second resistor. The current doubles.', c: q => q.prop('S1', 'on') && q.read('A1') > 0.016, do: set('S1', 'on', true) },
      { t: 'Change R2 to 10 kΩ. The total current barely changes — the small resistor dominates.', c: q => q.prop('R2', 'r') >= 10000 && q.prop('S1', 'on'), do: set('R2', 'r', 10000) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['ammeter', 'A1', -6, -9, 0], ['resistor', 'R1', 2, -6, 0, { r: 1000 }], ['switch', 'S1', -2, 0, 0], ['resistor', 'R2', 4, 0, 0, { r: 1000 }]],
      wires: [['B1.+', 'A1.+', [[-10, -10], [-5, -10]]], ['A1.−', 'R1.1', [[-7, -6]]], ['R1.1', 'S1.1', [[-4, -6]]], ['S1.2', 'R2.1'], ['R1.2', 'R2.2', [[6, -6]]], ['R2.2', 'B1.−', [[6, 4], [-10, 4]]]] } });

  les({ id: 'res-divider', t: 'The voltage divider', s: 'Two resistors share the supply voltage between them.',
    body: ['Two resistors in series across a supply make a <b>voltage divider</b>. The point between them sits at a voltage somewhere between 0 and the supply.',
      'If they are equal, it is exactly half. Make the bottom one bigger and the middle voltage rises. Sensors use this trick: swap one resistor for an LDR or thermistor and the middle voltage tracks light or heat.'],
    maths: ['<div class="formula">Vout = Vin × R2 ÷ (R1 + R2)</div>9 V × 10k ÷ (10k + 10k) = 4.5 V.'],
    tasks: [{ t: 'Read 4.5 V in the middle.', c: q => Math.abs(q.read('V1') - 4.5) < 0.1, do: () => {} },
      { t: 'Choose R2 so the middle is 3 V (hint: R2 = R1 ÷ 2).', c: q => Math.abs(q.read('V1') - 3) < 0.15, do: set('R2', 'r', 5000) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['resistor', 'R1', 0, -4, 1, { r: 10000 }], ['resistor', 'R2', 0, 4, 1, { r: 10000 }], ['voltmeter', 'V1', 6, 2, 0]],
      wires: [['B1.+', 'R1.1', [[-10, -6]]], ['R1.2', 'R2.1'], ['R2.2', 'B1.−', [[0, 8], [-10, 8]]], ['V1.+', '@0,0', [[7, 0]]], ['V1.−', '@0,8', [[5, 8]]]] } });

  les({ id: 'res-pot', t: 'The potentiometer', s: 'A knob that slides along a resistor: an adjustable divider.',
    body: ['A potentiometer has three legs: the two ends of a resistance track, and a <b>wiper</b> that slides along it when you turn the knob.',
      'With the ends across the battery, the wiper gives any voltage from 0 to 9 V — a voltage divider you can adjust. Used as a variable resistor, it dims an LED.'],
    maths: ['Wiper at 25 %: Vout = 9 × 0.75 = 6.75 V (measured from the far end).'],
    tasks: [{ t: 'Turn the knob all the way so the meter reads close to 0 V.', c: q => q.read('V1') < 0.3, do: set('VR1', 'pos', 100) },
      { t: 'Now set about 4.5 V.', c: q => Math.abs(q.read('V1') - 4.5) < 0.3, do: set('VR1', 'pos', 50) }],
    circuit: SL.INFO.pot.demo() });

  les({ id: 'res-dimmer', t: 'LED dimmer', s: 'A potentiometer as a variable resistor.',
    body: ['Use only one end and the wiper of a potentiometer and it becomes a variable resistor. Turn it and the current — and the LED’s brightness — changes.',
      'Always keep a fixed resistor in series too: at the end of its travel the pot has 0 Ω and the LED would get no protection.'],
    maths: ['Minimum resistance = 220 Ω: (9 − 2) ÷ 220 ≈ 32 mA. That is the brightest it can get.'],
    tasks: [{ t: 'Turn the knob to make the LED very dim.', c: q => q.lit('LED1') && q.brightness('LED1') < 0.25, do: set('VR1', 'pos', 85) },
      { t: 'Turn it the other way for full brightness.', c: q => q.brightness('LED1') > 0.9, do: set('VR1', 'pos', 2) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['pot', 'VR1', -4, -6, 0, { r: 5000, pos: 10 }], ['resistor', 'R1', 4, -6, 0, { r: 220 }], ['led', 'LED1', 8, -2, 1, { color: 'blue' }]],
      wires: [['B1.+', 'VR1.1'], ['VR1.W', 'R1.1', [[-4, -9], [2, -9]]], ['R1.2', 'LED1.A', [[8, -6]]], ['LED1.K', 'B1.−', [[8, 4], [-10, 4]]]] } });

  les({ id: 'res-pullup', t: 'Pull-up and pull-down', s: 'A resistor gives an input a definite level when the button is open.',
    body: ['A logic input connected only to a button is “floating” when the button is open: it is not connected to anything, so its level is undefined and can pick up noise.',
      'A <b>pull-down</b> resistor to 0 V holds it at 0 until the button connects it to +. A <b>pull-up</b> to + does the opposite. The resistor is big (10 kΩ) so pressing the button does not short anything.'],
    maths: ['Pressed: 5 V ÷ 10 kΩ = 0.5 mA flows through the pull-down. Harmless.'],
    tasks: [{ t: 'Press the button: the probe shows 1.', c: q => q.state('P1') === 1, do: set('SW1', 'pressed', true) },
      { t: 'Release it: thanks to R1, the probe shows a clean 0.', c: q => q.done(0) && q.state('P1') === 0, do: set('SW1', 'pressed', false) }],
    circuit: { parts: [['rail', 'VCC1', -6, -8, 0, { v: 5 }], ['button', 'SW1', -2, -4, 0], ['resistor', 'R1', 2, 2, 1, { r: 10000 }], ['logicprobe', 'P1', 6, -8, 0], ['ground', 'GND1', 2, 7, 0]],
      wires: [['VCC1.+', 'SW1.1', [[-6, -4]]], ['SW1.2', 'R1.1', [[2, -4]]], ['R1.2', 'GND1.GND'], ['P1.IN', '@2,-4', [[6, -4]]]] } });

  les({ id: 'res-power', t: 'Power and heat', s: 'Every resistor turns energy into heat: P = I² × R.',
    body: ['The energy a resistor takes from the current turns into heat. Small resistors are rated ¼ W; push more power through and they get hot, discolour and can burn.',
      'In this circuit, lower the resistance and watch it glow: the power rises as the current squared.'],
    maths: ['<div class="formula">P = V × I = V² ÷ R</div>9 V across 100 Ω: P = 81 ÷ 100 = 0.81 W — over three times a ¼ W resistor’s rating.'],
    tasks: [{ t: 'Lower R1 until it overheats (try 47 Ω).', c: q => q.prop('R1', 'r') <= 100 && q.rt('R1').P > 0.6, do: set('R1', 'r', 47) },
      { t: 'Choose a value where it stays under 0.25 W (P = 81 ÷ R).', c: q => q.done(0) && q.rt('R1').P < 0.25, do: set('R1', 'r', 470) }],
    circuit: loop(B9, [['switch', 'S1', { on: true }], R('R1', 1000), ['ammeter', 'A1', {}, '+', '−']]) });

  les({ id: 'res-e12', t: 'Standard values (E12)', s: 'Resistors come in a fixed series of values.',
    body: ['You will not find a 5 kΩ resistor in a kit. Resistors are made in standard series so each value is about 20 % above the last: the <b>E12</b> series is 10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82 — then ×10 and repeat.',
      'Work out what you need, then pick the nearest standard value (usually the next higher one, to be safe).'],
    maths: ['An LED at 15 mA from 9 V: (9 − 2) ÷ 0.015 = 467 Ω → use 470 Ω.'],
    tasks: [{ t: 'Pick the E12 value that gives the LED close to 10 mA: (9 − 2) ÷ 0.010 = 700 Ω → nearest standard: 680 Ω.', c: q => Math.abs(q.prop('R1', 'r') - 680) < 1, do: set('R1', 'r', 680) },
      { t: 'Check the current is between 9 and 11 mA.', c: q => q.read('A1') > 0.009 && q.read('A1') < 0.011, do: () => {} }],
    circuit: loop(B9, [R('R1', 2200), LED('LED1', 'red'), ['ammeter', 'A1', {}, '+', '−']]) });

  les({ id: 'res-bridge', t: 'Wheatstone bridge', s: 'Two dividers side by side: the meter between them reads zero when balanced.',
    body: ['Put two voltage dividers next to each other and connect a voltmeter between their middles. When both dividers have the same ratio, the middles are at the same voltage and the meter reads 0 — the bridge is <b>balanced</b>.',
      'Change one resistor even slightly and the meter swings. This makes the bridge very sensitive, so it is used in scales and strain gauges.'],
    maths: ['Balanced when R1 ÷ R2 = R3 ÷ R4.'],
    tasks: [{ t: 'Turn the trimmer until the meter reads (almost) 0 V.', c: q => Math.abs(q.read('V1')) < 0.05, do: set('VR1', 'pos', 25) },
      { t: 'Now change R1 to 1.2 kΩ: the bridge is out of balance.', c: q => q.prop('R1', 'r') !== 1000 && Math.abs(q.read('V1')) > 0.1, do: set('R1', 'r', 1200) }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['resistor', 'R1', -4, -4, 1, { r: 1000 }], ['resistor', 'R2', -4, 4, 1, { r: 1000 }], ['resistor', 'R3', 8, -4, 1, { r: 1000 }], ['trimmer', 'VR1', 8, 4, 1, { r: 2000, pos: 80 }], ['voltmeter', 'V1', 2, 3, 0]],
      wires: [['B1.+', 'R1.1', [[-12, -8]]], ['R1.1', 'R3.1', [[-4, -9], [8, -9]]], ['R1.2', 'R2.1'], ['R3.2', 'VR1.1'], ['R2.2', 'VR1.3', [[-4, 10], [8, 10]]], ['VR1.3', 'B1.−', [[8, 11], [-12, 11]]], ['V1.−', '@-4,0', [[1, 0]]], ['V1.+', '@10,4', [[3, 1], [10, 1]]]] } });

  /* ============================== 3. DIODES & LEDS ============================== */
  ch('diodes', 'Diodes & LEDs', 'One-way valves, light, forward voltages, rectifiers, RGB.');

  les({ id: 'led-oneway', t: 'An LED works one way only', s: 'The long leg (+) must point towards the battery’s +.',
    body: ['An LED — light-emitting diode — only lets current through in one direction: in at the <b>anode</b> (long leg, +), out at the <b>cathode</b> (short leg, −, flat side of the rim).',
      'Put it in backwards and nothing happens. Nothing is damaged at this voltage; it just blocks.'],
    maths: ['Reversed, the LED is like an open switch: current ≈ 0.'],
    tasks: [{ t: 'The LED is in backwards. Select it and press Flip (or F).', c: q => q.lit('LED1'), do: q => q.flip('LED1') }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['resistor', 'R1', -5, -6, 0, { r: 470 }], ['led', 'LED1', 1, -6, 0, { color: 'green' }, true]], wires: [['B1.+', 'R1.1'], ['R1.2', 'LED1.K'], ['LED1.A', 'B1.−', [[3, 3], [-10, 3]]]] } });

  les({ id: 'led-resistor', t: 'Every LED needs a resistor', s: 'Past its forward voltage, an LED’s current shoots up.',
    body: ['An LED does not limit its own current. Below about 2 V (red) it barely conducts; above, the current rises steeply. Straight on 9 V it would try to take amps and burn out in a flash.',
      'A resistor in series takes up the extra voltage and sets a safe current, about 10–20 mA.'],
    maths: ['<div class="formula">R = (Vsupply − VLED) ÷ I</div>(9 − 2) ÷ 0.015 ≈ 470 Ω.'],
    tasks: [{ t: 'Press the button to bypass the resistor. Poof!', c: q => q.broken('LED1'), do: set('SW1', 'pressed', true) },
      { t: 'Release the button and press Repair to get a new LED.', c: q => q.done(0) && q.lit('LED1'), do: q => { q.set('SW1', 'pressed', false); q.repair(); } }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['resistor', 'R1', -4, -6, 0, { r: 470 }], ['button', 'SW1', -4, -11, 0], ['led', 'LED1', 4, -6, 0]], wires: [['B1.+', 'R1.1'], ['R1.2', 'LED1.A'], ['R1.1', 'SW1.1', 'v'], ['R1.2', 'SW1.2', 'v'], ['LED1.K', 'B1.−', [[6, 3], [-10, 3]]]] } });

  les({ id: 'led-colours', t: 'Colours and volts', s: 'Red needs about 2 V, blue and white about 3 V.',
    body: ['Each LED colour is made from a different semiconductor, and the colour of the light sets the voltage it needs: higher-energy light (blue) needs more volts.',
      'Red ≈ 1.9 V, yellow ≈ 2.0 V, green ≈ 2.2 V, blue and white ≈ 3.1 V. That is why a 3 V coin cell can just about light a white LED but a 1.5 V cell cannot light any.'],
    maths: ['The voltmeter across the LED shows its forward voltage.'],
    tasks: [{ t: 'Read the red LED’s voltage (about 1.9 V).', c: q => q.read('V1') > 1.7 && q.read('V1') < 2.1 && q.prop('LED1', 'color') === 'red', do: () => {} },
      { t: 'Change the LED colour to blue (properties) and read again.', c: q => q.prop('LED1', 'color') === 'blue' && q.read('V1') > 2.8, do: set('LED1', 'color', 'blue') }],
    circuit: loop(B9, [R('R1', 470), LED('LED1', 'red')], { parts: [['voltmeter', 'V1', 7, 1, 0]], wires: [['V1.+', '@-1,-6', [[8, -3], [-1, -3]]], ['V1.−', '@3,2', [[6, 2]]]] }) });

  les({ id: 'led-diode', t: 'The plain diode', s: 'A one-way valve that protects against batteries put in backwards.',
    body: ['A plain silicon diode is an LED without the light. It conducts forwards with a drop of about 0.7 V and blocks backwards.',
      'Put one in series with a circuit and it stops anything bad happening if the battery is connected the wrong way round.'],
    maths: ['Forward: about 0.7 V lost across the diode. Reverse: no current.'],
    tasks: [{ t: 'Flip the battery (select it, then Flip). The motor stops instead of spinning backwards.', c: q => q.isFlipped('B1') && !q.lit('LP1'), do: q => q.flip('B1') },
      { t: 'Flip it back.', c: q => q.done(0) && !q.isFlipped('B1') && q.lit('LP1'), do: q => q.flip('B1') }],
    circuit: loop(B9, [['diode', 'D1', {}, 'A', 'K'], ['lamp', 'LP1', { v: 9, w: 0.5 }]]) });

  les({ id: 'led-zener', t: 'Zener diode', s: 'Used backwards, it holds a fixed voltage.',
    body: ['A Zener diode is made to conduct backwards at an exact voltage, for example 5.1 V. Put it in reverse (band towards +) with a resistor in series.',
      'Whatever the supply (as long as it is higher), the Zener lets just enough current through to keep 5.1 V across itself. It is a simple voltage reference.'],
    maths: ['Resistor current = (Vin − Vz) ÷ R. With 9 V: (9 − 5.1) ÷ 470 ≈ 8 mA.'],
    tasks: [{ t: 'Check the meter reads about 5.1 V.', c: q => Math.abs(q.read('V1') - 5.1) < 0.25, do: () => {} },
      { t: 'Change the pack to 8 cells (12 V): the output stays near 5.1 V.', c: q => q.prop('B1', 'cells') === 8 && Math.abs(q.read('V1') - 5.1) < 0.35, do: set('B1', 'cells', 8) }],
    circuit: SL.INFO.zener.demo() });

  les({ id: 'led-bridge', t: 'Bridge rectifier', s: 'Four diodes turn AC into DC.',
    body: ['AC pushes one way, then the other. A bridge of four diodes steers both halves the same way out of its + leg, so the load always gets current in the same direction.',
      'The result is DC, but bumpy: it falls to zero twice per cycle. A capacitor can smooth it (see the capacitor chapter).'],
    maths: ['Two diodes conduct at a time: about 1.4 V is lost.'],
    tasks: [{ t: 'Watch the LED after the bridge: it lights on both halves of each swing.', c: q => q.t > 1.5 && q.ever('LED1'), do: () => {} }],
    circuit: SL.INFO.bridge.demo() });

  les({ id: 'led-series', t: 'LEDs in series', s: 'One current, but each LED needs its own volts.',
    body: ['Two LEDs in a row share one current, and their voltages add: two red LEDs need about 4 V before anything lights.',
      'That saves current but needs a higher supply. With too many LEDs in series nothing lights at all.'],
    maths: ['R = (9 − 2 × 1.9) ÷ 0.015 ≈ 350 Ω → 330 Ω.'],
    tasks: [{ t: 'Both LEDs light.', c: q => q.lit('LED1') && q.lit('LED2'), do: () => {} },
      { t: 'Change the supply to 2 cells (3 V): too little for two LEDs.', c: q => q.prop('B1', 'cells') === 2 && !q.lit('LED1'), do: set('B1', 'cells', 2) }],
    circuit: loop(['batpack', 'B1', { cells: 6 }], [R('R1', 330), LED('LED1'), LED('LED2')]) });

  les({ id: 'led-parallel', t: 'LEDs in parallel', s: 'Give every LED its own resistor.',
    body: ['LEDs in parallel each need their own resistor. If two LEDs share one resistor, the one with the slightly lower forward voltage hogs the current — and different colours do not share at all.',
      'Here a red and a blue LED share one resistor: only the red one lights. Give each its own resistor and both work.'],
    maths: ['Red needs ≈ 1.9 V, blue ≈ 3.1 V. Parallel parts have the same voltage, so blue never reaches its 3.1 V.'],
    tasks: [{ t: 'See that only the red LED is lit.', c: q => q.lit('LED1') && !q.lit('LED2'), do: () => {} },
      { t: 'Press the button to switch the red LED out of the circuit: now the blue one lights.', c: q => q.lit('LED2'), do: set('SW1', 'pressed', true) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['resistor', 'R1', -4, -6, 0, { r: 330 }], ['buttonnc', 'SW1', 2, -6, 0], ['led', 'LED1', 8, -6, 0, { color: 'red' }], ['led', 'LED2', 8, 0, 0, { color: 'blue' }]],
      wires: [['B1.+', 'R1.1'], ['R1.2', 'SW1.1'], ['SW1.2', 'LED1.A'], ['R1.2', 'LED2.A', [[-1, 0]]], ['LED1.K', 'LED2.K', [[11, -6], [11, 0]]], ['LED2.K', 'B1.−', [[11, 4], [-10, 4]]]] } });

  les({ id: 'led-rgb', t: 'RGB colour mixing', s: 'Red, green and blue light add up to any colour.',
    body: ['An RGB LED holds three LEDs under one lens. Your eye mixes their light: red + green looks yellow, green + blue cyan, all three white.',
      'Each colour has its own switch and resistor here. (Its common leg, −, goes to ground — the ⏚ symbols are all joined.)'],
    maths: ['Screens work the same way: every pixel is a tiny red, green and blue light.'],
    tasks: [{ t: 'Make pure red: only the red switch (S1) on.', c: q => q.rt('LED1').r > 0.2 && q.rt('LED1').g < 0.03 && q.rt('LED1').bl < 0.03, do: q => { q.set('S2', 'on', false); q.set('S3', 'on', false); q.set('S1', 'on', true); } },
      { t: 'Make yellow: red and green on, blue off.', c: q => q.rt('LED1').r > 0.2 && q.rt('LED1').g > 0.2 && q.rt('LED1').bl < 0.03, do: q => { q.set('S2', 'on', true); } },
      { t: 'All three on: white.', c: q => q.rt('LED1').r > 0.2 && q.rt('LED1').g > 0.2 && q.rt('LED1').bl > 0.2, do: q => { q.set('S3', 'on', true); } }],
    circuit: SL.INFO.rgbled.demo() });

  /* ============================== 4. CAPACITORS ============================== */
  ch('capacitors', 'Capacitors', 'Storing charge, RC timing, fading, smoothing, delays.');

  les({ id: 'cap-tank', t: 'Like a water tank', s: 'A capacitor fills up with charge, then the current stops.',
    body: ['Picture a tank with a rubber sheet across the middle. Water can push in on one side, stretching the sheet, but it cannot get through. As the sheet stretches, it pushes back harder until the flow stops.',
      'A capacitor is two metal plates with a thin insulator between: current flows in while it charges, then stops. The fuller it is, the higher its voltage.'],
    maths: ['Charge Q = C × V. A 1000 µF capacitor at 9 V holds 0.009 coulombs.'],
    tasks: [{ t: 'Hold the button and watch the current fall as the capacitor fills.', c: q => q.prop('SW1', 'pressed') && q.rt('C1').Vc > 6, do: set('SW1', 'pressed', true), wait: 3 },
      { t: 'Let go. The capacitor keeps its charge (the meter stays up).', c: q => q.done(0) && !q.prop('SW1', 'pressed') && q.read('V1') > 5, do: set('SW1', 'pressed', false) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['button', 'SW1', -4, -6, 0], ['resistor', 'R1', 2, -6, 0, { r: 1000 }], ['elcap', 'C1', 6, 0, 1, { c: 1000e-6 }], ['voltmeter', 'V1', 12, 1, 0]],
      wires: [['B1.+', 'SW1.1'], ['SW1.2', 'R1.1'], ['R1.2', 'C1.+', [[6, -6]]], ['C1.−', 'B1.−', [[6, 6], [-10, 6]]], ['V1.+', '@6,-6', [[13, -6]]], ['V1.−', '@11,6', 'v'], ['@11,6', '@6,6']] } });

  les({ id: 'cap-rc', t: 'Time constant: R × C', s: 'Through a resistor, a capacitor charges along a curve.',
    body: ['The bigger the resistor, the slower the current trickles in; the bigger the capacitor, the more it holds. Together they set the time it takes to charge.',
      'After one <b>time constant</b> τ = R × C it reaches 63 % of the supply; after five, it is practically full. The oscilloscope draws the curve.'],
    maths: ['<div class="formula">τ = R × C</div>10 kΩ × 100 µF = 1 second. 63 % of 9 V = 5.7 V after 1 s.'],
    tasks: [{ t: 'Switch on and watch the curve on the scope.', c: q => q.prop('S1', 'on') && q.rt('C1').Vc > 5, do: set('S1', 'on', true), wait: 2 },
      { t: 'Switch off: the capacitor discharges through R2 along the same kind of curve.', c: q => q.done(0) && !q.prop('S1', 'on') && q.rt('C1').Vc < 3, do: set('S1', 'on', false), wait: 3 }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['switch', 'S1', -6, -6, 0], ['resistor', 'R1', 0, -6, 0, { r: 10000 }], ['elcap', 'C1', 4, 0, 1, { c: 100e-6 }], ['resistor', 'R2', -2, 0, 1, { r: 10000 }], ['scope', 'SC1', 13, 0, 0, { tb: 5, vd: 2 }]],
      wires: [['B1.+', 'S1.1'], ['S1.2', 'R1.1'], ['R1.2', 'C1.+', [[4, -6]]], ['C1.−', 'B1.−', [[4, 6], [-12, 6]]], ['R2.1', '@-2,-6', 'v'], ['R2.2', '@-2,6', 'v'], ['SC1.CH1', '@4,-6', [[11, -9], [4, -9]]], ['SC1.GND', '@15,6', 'v'], ['@15,6', '@4,6']] } });

  les({ id: 'cap-fade', t: 'Fading light', s: 'A charged capacitor keeps an LED going for a moment.',
    body: ['Charge the capacitor, then remove the battery: it gives its stored charge back through the LED, which fades out as the voltage falls.',
      'A bigger capacitor keeps it glowing longer.'],
    maths: ['Fade time ≈ R × C: 470 Ω × 2200 µF ≈ 1 s.'],
    tasks: [{ t: 'Press and hold the button, then let go and watch the fade.', c: q => q.done(-1) || (q.ever2('SW1') && !q.prop('SW1', 'pressed') && q.lit('LED1')), do: q => { q.set('SW1', 'pressed', true); q.wait(0.5); q.set('SW1', 'pressed', false); } },
      { t: 'Make the capacitor bigger (4.7 mF) for a longer fade.', c: q => q.prop('C1', 'c') >= 4e-3, do: set('C1', 'c', 4.7e-3) }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['button', 'SW1', -4, -6, 0], ['elcap', 'C1', 2, 0, 1, { c: 2200e-6 }], ['resistor', 'R1', 6, -6, 0, { r: 470 }], ['led', 'LED1', 10, 0, 1, { color: 'yellow' }]],
      wires: [['B1.+', 'SW1.1'], ['SW1.2', 'C1.+', [[2, -6]]], ['C1.+', 'R1.1', [[2, -7], [4, -7], [4, -6]]], ['R1.2', 'LED1.A', [[10, -6]]], ['LED1.K', 'B1.−', [[10, 6], [-10, 6]]], ['C1.−', '@2,6', 'v']] } });

  les({ id: 'cap-flash', t: 'Only while charging', s: 'In series, a capacitor passes current only while it fills.',
    body: ['Put the capacitor in line with the LED. When you switch on, current flows while it charges and the LED flashes — then goes dark, though the switch is still on.',
      'This is why capacitors pass changes (like audio signals) but block steady DC.'],
    maths: ['The flash lasts about R × C. In position B, resistor R2 empties the capacitor again.'],
    tasks: [{ t: 'Tap the switch to A: one flash, then dark.', c: q => q.prop('S1', 'pos') === 'A' && q.ever('LED1') && !q.lit('LED1'), do: set('S1', 'pos', 'A'), wait: 2 },
      { t: 'Tap it to B (R2 empties the capacitor), wait a second, then back to A for another flash.', c: q => q.done(0) && q.count2('S1') >= 2 && q.ever('LED1'), do: q => { q.set('S1', 'pos', 'B'); q.wait(1.5); q.set('S1', 'pos', 'A'); }, wait: 0.3 }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['spdt', 'S1', -6, -6, 0, { pos: 'B' }, true], ['elcap', 'C1', 2, -6, 0, { c: 470e-6 }], ['resistor', 'R1', 8, -6, 0, { r: 470 }], ['led', 'LED1', 12, -1, 1, { color: 'green' }], ['resistor', 'R2', -8, 0, 1, { r: 1000 }]],
      wires: [['B1.+', 'S1.A', [[-12, -7]]], ['S1.COM', 'C1.+'], ['C1.−', 'R1.1'], ['R1.2', 'LED1.A', [[12, -6]]], ['LED1.K', 'B1.−', [[12, 5], [-12, 5]]], ['S1.B', 'R2.1'], ['R2.2', '@-8,5']] } });

  les({ id: 'cap-pair', t: 'Capacitors in parallel & series', s: 'In parallel their capacitance adds — the opposite of resistors.',
    body: ['Two capacitors side by side act like one with bigger plates: their capacitances add, so they hold more and take longer to fill.',
      'In series it is the other way round: the total is smaller than either one.'],
    maths: ['<div class="formula">Parallel: C = C1 + C2\nSeries: 1/C = 1/C1 + 1/C2</div>'],
    tasks: [{ t: 'Charge with only C1 (switch S2 off) and note how fast the meter rises.', c: q => !q.prop('S2', 'on') && q.prop('S1', 'on') && q.read('V1') > 7, do: set('S1', 'on', true), wait: 2.5 },
      { t: 'Discharge (switch S1 off and press the button), add C2 with S2, then charge again — slower.', c: q => q.done(0) && q.prop('S2', 'on') && q.prop('S1', 'on') && q.read('V1') > 2, do: q => { q.set('S1', 'on', false); q.set('SW1', 'pressed', true); q.wait(0.3); q.set('SW1', 'pressed', false); q.set('S2', 'on', true); q.set('S1', 'on', true); }, wait: 1 }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['switch', 'S1', -6, -6, 0], ['resistor', 'R1', 0, -6, 0, { r: 2200 }], ['elcap', 'C1', 4, 0, 1, { c: 220e-6 }], ['switch', 'S2', 8, -6, 0], ['elcap', 'C2', 12, 0, 1, { c: 470e-6 }], ['button', 'SW1', 0, 0, 1], ['voltmeter', 'V1', 18, 1, 0]],
      wires: [['B1.+', 'S1.1'], ['S1.2', 'R1.1'], ['R1.2', 'C1.+', [[4, -6]]], ['C1.+', 'S2.1', [[4, -6]]], ['S2.2', 'C2.+', [[12, -6]]], ['C1.−', 'C2.−', [[4, 6], [12, 6]]], ['C1.−', 'B1.−', [[4, 7], [-12, 7]]], ['SW1.1', '@0,-5', [[0, -3]]], ['@0,-5', '@4,-5'], ['SW1.2', '@0,7', 'v'], ['V1.+', '@4,-6', [[19, -9], [4, -9]]], ['V1.−', '@17,6', 'v'], ['@17,6', '@12,6']] } });

  les({ id: 'cap-smooth', t: 'Smoothing', s: 'A capacitor fills the gaps in bumpy DC.',
    body: ['After a diode, AC becomes DC in bumps: on for half of each cycle, off for the other half. An LED on it flickers.',
      'A big capacitor across the output charges on each bump and feeds the load in between. The scope shows the ripple shrink.'],
    maths: ['Ripple ≈ I ÷ (f × C). Bigger C → smaller ripple.'],
    tasks: [{ t: 'Switch the capacitor in with S1 and watch the scope trace flatten.', c: q => q.prop('S1', 'on'), do: set('S1', 'on', true), wait: 1 },
      { t: 'Try a smaller capacitor (100 µF): more ripple again.', c: q => q.prop('C1', 'c') <= 1.5e-4 && q.prop('S1', 'on'), do: set('C1', 'c', 100e-6) }],
    circuit: { parts: [['acsource', 'AC1', -12, 0, 3, { amp: 9, f: 10 }], ['diode', 'D1', -6, -6, 0], ['switch', 'S1', 0, -2, 1], ['elcap', 'C1', 0, 4, 1, { c: 2200e-6 }], ['resistor', 'R1', 6, -2, 1, { r: 470 }], ['led', 'LED1', 6, 4, 1], ['scope', 'SC1', 15, 0, 0, { tb: 0.2, vd: 2 }]],
      wires: [['AC1.2', 'D1.A', [[-12, -6]]], ['D1.K', 'S1.1', [[0, -6]]], ['S1.2', 'C1.+'], ['D1.K', 'R1.1', [[6, -6]]], ['R1.2', 'LED1.A'], ['C1.−', 'LED1.K', [[0, 8], [6, 8]]], ['LED1.K', 'AC1.1', [[6, 9], [-12, 9]]], ['SC1.CH1', '@6,-6', [[13, -6]]], ['SC1.GND', '@17,9', 'v'], ['@17,9', '@6,9']] } });

  les({ id: 'cap-delay', t: 'Timed delay', s: 'Press once; the light stays on for a while.',
    body: ['Like a stair light on a timer: a quick press fills the capacitor in an instant. Then it slowly empties into a transistor’s base, keeping the LED on until the voltage gets too low.',
      'A bigger capacitor or base resistor gives a longer delay.'],
    maths: ['The decay time is set by R × C: 22 kΩ × 100 µF = 2.2 s. The LED fades out over about 10 s.'],
    tasks: [{ t: 'Give the button a short press.', c: q => q.ever2('SW1') && q.lit('LED1'), do: q => { q.set('SW1', 'pressed', true); q.wait(0.2); q.set('SW1', 'pressed', false); } },
      { t: 'Wait until the LED fades out by itself.', c: q => q.done(0) && q.brightness('LED1') < 0.05, do: () => {}, wait: 14 }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['button', 'SW1', -6, -8, 0], ['elcap', 'C1', -2, 0, 1, { c: 100e-6 }], ['resistor', 'RB', 3, -4, 0, { r: 22000 }], ['npn', 'Q1', 7, -4, 0], ['resistor', 'RC', 8, -10, 1, { r: 470 }], ['led', 'LED1', 12, -12, 2]],
      wires: [['B1.+', 'SW1.1', [[-12, -8]]], ['SW1.2', 'C1.+', [[-2, -8]]], ['RB.1', '@-2,-4'], ['RB.2', 'Q1.B'], ['Q1.C', 'RC.2'], ['RC.1', 'LED1.K'], ['LED1.A', '@-12,-8', [[14, -14], [-12, -14]]], ['C1.−', '@-2,6', 'v'], ['Q1.E', '@8,6', 'v'], ['@8,6', 'B1.−', [[-12, 6]]]] } });

  les({ id: 'cap-code', t: 'Reading the code', s: 'Two digits and a number of zeros, in picofarads.',
    body: ['Small ceramic capacitors carry a three-digit code: two digits, then how many zeros follow, in picofarads (pF).',
      '104 = 10 and four zeros = 100 000 pF = 100 nF = 0.1 µF. 103 = 10 nF, 102 = 1 nF, 220 = 22 pF. Electrolytics simply print their value, like 470 µF 25 V.'],
    maths: ['1 µF = 1000 nF = 1 000 000 pF.'],
    tasks: [{ t: 'Set C1 to “104” (100 nF). The printed code on the part changes.', c: q => Math.abs(q.prop('C1', 'c') - 100e-9) < 1e-12, do: set('C1', 'c', 100e-9) },
      { t: 'Now set the value that is printed “472”.', c: q => Math.abs(q.prop('C1', 'c') - 4.7e-9) < 1e-12, do: set('C1', 'c', 4.7e-9) }],
    circuit: { parts: [['capacitor', 'C1', 0, 0, 0, { c: 10e-9 }]], wires: [] } });

  /* ============================== 5. COILS & MAGNETS ============================== */
  ch('coils', 'Coils & magnets', 'Inductors, relays, motors, spikes and buzzers.');

  les({ id: 'coil-slow', t: 'A coil resists change', s: 'Current through an inductor builds up slowly.',
    body: ['Current through a coil builds a magnetic field. Building the field takes energy and time, so when you switch on, the current rises gradually.',
      'The lamp in series with the big coil comes on slowly. The time constant is L ÷ R.'],
    maths: ['<div class="formula">τ = L ÷ R</div>2 H ÷ (10 Ω + bulb) — a fraction of a second.'],
    tasks: [{ t: 'Switch on and watch the bulb brighten gradually.', c: q => q.prop('S1', 'on') && q.lit('LP1'), do: set('S1', 'on', true), wait: 1 },
      { t: 'Make the coil 10 H: even slower.', c: q => q.prop('L1', 'l') >= 9, do: set('L1', 'l', 10) }],
    circuit: SL.INFO.inductor.demo() });

  les({ id: 'coil-spike', t: 'The spike and the flyback diode', s: 'Switching a coil off makes a voltage spike.',
    body: ['Switch off the current through a coil and its collapsing field tries to keep the current flowing. With nowhere to go, the voltage jumps very high — easily hundreds of volts — which can kill transistors.',
      'A diode across the coil, band towards +, gives the current a safe path round and round until it dies away. It is called a <b>flyback</b> diode. Here an LED plays the role, so you can see the energy.'],
    maths: ['V = L × (change of current ÷ time). Fast switch-off → huge V.'],
    tasks: [{ t: 'Turn the switch on, then off: the LED across the coil flashes as the coil empties.', c: q => q.ever('LED1'), do: q => { q.set('S1', 'on', true); q.wait(1); q.set('S1', 'on', false); } }],
    circuit: { parts: [['battery9', 'B1', -10, 0, 3], ['switch', 'S1', -4, -6, 0], ['inductor', 'L1', 4, 0, 1, { l: 1, rs: 50 }], ['led', 'LED1', 9, 0, 3, { color: 'red' }]],
      wires: [['B1.+', 'S1.1'], ['S1.2', 'L1.1', [[4, -6]]], ['L1.2', 'B1.−', [[4, 6], [-10, 6]]], ['LED1.K', '@9,-6', 'v'], ['@9,-6', '@4,-6'], ['LED1.A', '@9,6', 'v'], ['@9,6', '@4,6']] } });

  les({ id: 'coil-relay', t: 'The relay', s: 'An electromagnet flips a switch in another circuit.',
    body: ['A relay is a coil and a switch in one box. Power the coil and its magnet pulls the switch over: COM moves from NC (normally closed) to NO (normally open).',
      'The two circuits are completely separate, so a small 5 V signal can switch a mains lamp safely.'],
    maths: ['Coil current: 9 V ÷ 120 Ω = 75 mA — well above the 25 mA it needs.'],
    tasks: [{ t: 'Switch the coil on: the green LED lights, the red one goes out.', c: q => q.lit('LED1') && !q.lit('LED2'), do: set('S1', 'on', true) },
      { t: 'And off again.', c: q => q.done(0) && q.lit('LED2'), do: set('S1', 'on', false) }],
    circuit: SL.INFO.relay.demo() });

  les({ id: 'coil-motor', t: 'Motors spin both ways', s: 'Reverse the current and a DC motor reverses.',
    body: ['A DC motor turns electrical energy into rotation. Coils on the shaft are pushed round by magnets.',
      'Swap the wires and it spins the other way. Spinning also makes the motor act like a generator, pushing back against the battery — that is why a stalled motor takes much more current than a spinning one.'],
    maths: ['More volts → faster.'],
    tasks: [{ t: 'Watch the fan. Then flip the battery pack.', c: q => q.isFlipped('B1') && q.rt('M1').w < -5, do: q => q.flip('B1'), wait: 1 },
      { t: 'Add cells: it spins faster.', c: q => q.prop('B1', 'cells') >= 4, do: set('B1', 'cells', 4) }],
    circuit: loop(['batpack', 'B1', { cells: 2 }], [['switch', 'S1', { on: true }], ['motor', 'M1', {}]]) });

  les({ id: 'coil-reed', t: 'Reed switch alarm', s: 'A magnet on the door, a reed switch on the frame.',
    body: ['Door alarms hide a reed switch in the frame and a magnet in the door. Door closed: magnet near, switch closed.',
      'Here the reed switch holds a transistor off. Open the door (take the magnet away) and the switch opens, the base resistor turns the transistor on, and the buzzer sounds.'],
    maths: ['When the reed is closed it shorts the base to −: Vbe = 0 V, transistor off.'],
    tasks: [{ t: 'Tap the reed switch to take the magnet away (open the door).', c: q => !q.prop('RS1', 'magnet') && q.rt('BZ1').on, do: set('RS1', 'magnet', false) },
      { t: 'Close the door again.', c: q => q.done(0) && q.prop('RS1', 'magnet') && !q.rt('BZ1').on, do: set('RS1', 'magnet', true) }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['resistor', 'R1', -4, -8, 1, { r: 10000 }], ['reed', 'RS1', -4, 2, 1, { magnet: true }], ['npn', 'Q1', 4, -2, 0], ['buzzer', 'BZ1', 5, -9, 1]],
      wires: [['B1.+', 'R1.1', [[-12, -12], [-4, -12]]], ['R1.2', 'RS1.1', 'v'], ['RS1.1', 'Q1.B', [[-4, -2]]], ['RS1.2', '@-4,6', 'v'], ['@-4,6', 'B1.−', [[-12, 6]]], ['Q1.E', '@5,6', 'v'], ['@5,6', '@-4,6'], ['Q1.C', 'BZ1.−'], ['BZ1.+', '@5,-12', 'v'], ['@5,-12', '@-4,-12']] } });

  les({ id: 'coil-buzzer', t: 'Buzzer and speaker', s: 'A buzzer beeps on DC; a speaker needs a changing current.',
    body: ['An active buzzer has its own oscillator: give it DC (the right way round) and it beeps.',
      'A speaker is just a coil on a cone: steady DC only pushes the cone once and holds it. To make a tone, the current must switch on and off hundreds of times a second — here a signal generator does it.',
      'Turn sound on with the speaker icon on the board.'],
    maths: ['Pitch = frequency. 440 Hz is the note A.'],
    tasks: [{ t: 'Press the button to sound the buzzer.', c: q => q.rt('BZ1').on, do: set('SW1', 'pressed', true) },
      { t: 'Set the generator to 440 Hz for the speaker.', c: q => Math.abs(q.prop('GEN1', 'f') - 440) < 5, do: set('GEN1', 'f', 440) }],
    circuit: { parts: [['battery9', 'B1', -12, -6, 3], ['button', 'SW1', -6, -12, 0], ['buzzer', 'BZ1', 0, -12, 0], ['siggen', 'GEN1', -12, 6, 3, { f: 220, amp: 5 }], ['resistor', 'R1', -6, 2, 0, { r: 47 }], ['speaker', 'SPK1', 2, 2, 0]],
      wires: [['B1.+', 'SW1.1', [[-12, -12]]], ['SW1.2', 'BZ1.+'], ['BZ1.−', 'B1.−', [[2, -2], [-12, -2]]], ['GEN1.2', 'R1.1', [[-12, 2]]], ['R1.2', 'SPK1.1'], ['SPK1.2', 'GEN1.1', [[4, 10], [-12, 10]]]] } });

  /* ============================== 6. SWITCHES ============================== */
  ch('switches', 'Switches & buttons', 'Push buttons, toggles, AND and OR with switches, two-way lights.');

  les({ id: 'sw-push', t: 'Push to light', s: 'A push button connects only while you hold it.',
    body: ['A push button has a spring that keeps its contacts apart. Press it and they touch; let go and they spring apart.',
      'It is “normally open”. Doorbells and keyboard keys work this way.'],
    maths: [],
    tasks: [{ t: 'Press and hold the button.', c: q => q.lit('LED1'), do: set('SW1', 'pressed', true) },
      { t: 'Let go.', c: q => q.done(0) && !q.lit('LED1'), do: set('SW1', 'pressed', false) }],
    circuit: SL.INFO.button.demo() });

  les({ id: 'sw-toggle', t: 'Slide switch', s: 'A switch stays where you put it.',
    body: ['Toggle and slide switches stay in position. A two-way slide switch sends the current to one side or the other: one LED or the other, never both.'],
    maths: [],
    tasks: [{ t: 'Tap the switch: the current goes to the other LED.', c: q => q.prop('S1', 'pos') === 'B' && q.lit('LED2'), do: set('S1', 'pos', 'B') }],
    circuit: SL.INFO.spdt.demo() });

  les({ id: 'sw-andor', t: 'AND & OR with switches', s: 'Series means AND, parallel means OR.',
    body: ['Two switches in series must both be on for current to flow: <b>AND</b>. Two in parallel: either one is enough: <b>OR</b>.',
      'This is logic — the same idea that computers use, just with switches instead of transistors.'],
    maths: ['AND: 1·1 = 1. OR: 1 + 0 = 1.'],
    tasks: [{ t: 'Light the AND LED (top).', c: q => q.lit('LED1'), do: q => { q.set('S1', 'on', true); q.set('S2', 'on', true); } },
      { t: 'Light the OR LED (bottom) with just one switch.', c: q => q.lit('LED2') && (q.prop('S3', 'on') !== q.prop('S4', 'on')), do: q => { q.set('S3', 'on', true); } }],
    circuit: { parts: [['battery9', 'B1', -14, 0, 3], ['switch', 'S1', -8, -8, 0], ['switch', 'S2', -2, -8, 0], ['resistor', 'R1', 4, -8, 0, { r: 470 }], ['led', 'LED1', 10, -8, 0], ['switch', 'S3', -6, 0, 0], ['switch', 'S4', -6, 4, 0], ['resistor', 'R2', 2, 0, 0, { r: 470 }], ['led', 'LED2', 8, 0, 0, { color: 'green' }]],
      wires: [['B1.+', 'S1.1', [[-14, -8]]], ['S1.2', 'S2.1'], ['S2.2', 'R1.1'], ['R1.2', 'LED1.A'], ['S1.1', 'S3.1', [[-11, -8], [-11, 0]]], ['S3.1', 'S4.1', 'v'], ['S3.2', 'R2.1'], ['S3.2', 'S4.2', 'v'], ['R2.2', 'LED2.A'], ['LED1.K', 'LED2.K', [[14, -8], [14, 0]]], ['LED2.K', 'B1.−', [[14, 8], [-14, 8]]]] } });

  les({ id: 'sw-twoway', t: 'Two-way stair light', s: 'Switch the same light from the top and the bottom.',
    body: ['Stair lights use two changeover switches joined by two wires. The lamp is on when both switches point to the same wire.',
      'Flip either switch and it changes the state, wherever the other one is.'],
    maths: ['It is XOR, inverted: same positions → on.'],
    tasks: [{ t: 'Turn the light off with the bottom switch.', c: q => !q.lit('LP1') && q.prop('S1', 'pos') === 'B', do: set('S1', 'pos', 'B') },
      { t: 'Turn it on again with the top switch.', c: q => q.done(0) && q.lit('LP1'), do: set('S2', 'pos', 'B') }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['spdt', 'S1', -6, -6, 0], ['spdt', 'S2', 6, -6, 0, {}, true], ['lamp', 'LP1', 12, 0, 1, { v: 9, w: 0.5 }]],
      wires: [['B1.+', 'S1.COM'], ['S1.A', 'S2.A'], ['S1.B', 'S2.B'], ['S2.COM', 'LP1.1', [[12, -6]]], ['LP1.2', 'B1.−', [[12, 6], [-12, 6]]]] } });

  les({ id: 'sw-nc', t: 'Normally closed: the alarm loop', s: 'A broken wire should also raise the alarm.',
    body: ['Alarm systems wire their sensors in a loop of normally-closed contacts. All closed: the alarm stays quiet. Any sensor opening — or a burglar cutting the wire — breaks the loop.',
      'Here a NC button holds a transistor off. Press it (open the loop) and the LED warns you.'],
    maths: [],
    tasks: [{ t: 'Press the NC button to “open a window”.', c: q => q.lit('LED1'), do: set('SW1', 'pressed', true) }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['resistor', 'R1', -4, -8, 1, { r: 10000 }], ['buttonnc', 'SW1', -4, 2, 1], ['npn', 'Q1', 4, -2, 0], ['resistor', 'RC', 5, -8, 1, { r: 470 }], ['led', 'LED1', 9, -12, 2, { color: 'red' }]],
      wires: [['B1.+', 'R1.1', [[-12, -12], [-4, -12]]], ['R1.2', 'SW1.1', 'v'], ['@-4,-2', 'Q1.B'], ['SW1.2', '@-4,6', 'v'], ['@-4,6', 'B1.−', [[-12, 6]]], ['Q1.E', '@5,6', 'v'], ['@5,6', '@-4,6'], ['Q1.C', 'RC.2'], ['RC.1', 'LED1.K', [[5, -12]]], ['LED1.A', '@11,-13', [[11, -12]]], ['@11,-13', '@-4,-13'], ['@-4,-13', '@-4,-12']] } });
})();
