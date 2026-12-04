/* Spark Lab — lessons, part 2: transistors, sensors, op-amps, the 555, logic, power & projects. */
(function () {
  'use strict';
  const SL = window.SL, ch = SL.chap, les = SL.les, loop = SL.loop;
  const set = (n, k, v) => q => q.set(n, k, v);
  const B9 = ['battery9', 'B1'];

  /* ============================== 7. TRANSISTORS ============================== */
  ch('transistors', 'Transistors', 'Current switches, gain, NPN and PNP, MOSFETs, touch switches, oscillators.');

  // NPN low-side switch used in several lessons
  const npnSwitch = (rb, extra) => ({ parts: [['battery9', 'B1', -12, 0, 3], ['switch', 'S1', -6, -2, 0], ['resistor', 'RB', 0, -2, 0, { r: rb }], ['npn', 'Q1', 4, -2, 0], ['resistor', 'RC', 5, -8, 1, { r: 470 }], ['led', 'LED1', 9, -10, 0], ['ammeter', 'AB', 0, 4, 0]].concat(extra || []),
    wires: [['B1.+', 'S1.1', [[-12, -2]]], ['S1.2', 'RB.1'], ['RB.2', 'Q1.B'], ['Q1.C', 'RC.2'], ['RC.1', 'LED1.K', [[5, -10]]], ['LED1.A', '@13,-10'], ['@13,-10', '@-12,-10', [[13, -12], [-12, -12]]], ['@-12,-10', '@-12,-2'], ['Q1.E', 'AB.+', [[5, 8], [1, 8], [1, 6]]], ['AB.−', 'B1.−', [[-1, 8], [-12, 8]]]] });

  les({ id: 'tr-switch', t: 'A current switch', s: 'A small base current lets a big collector current flow.',
    body: ['A transistor has three legs: <b>collector</b> (C), <b>base</b> (B) and <b>emitter</b> (E). Current into the base opens the way from collector to emitter.',
      'Here a switch sends a tiny current through a 10 kΩ resistor into the base. That turns on the much bigger LED current. A transistor lets a weak signal — from a sensor or a chip — control a big load.'],
    maths: ['Base current: (9 − 0.65) ÷ 10 000 ≈ 0.8 mA. LED current ≈ 15 mA.'],
    tasks: [{ t: 'Switch on. Compare the base current (meter) with the LED current.', c: q => q.lit('LED1') && q.read('AB') > 0.005, do: set('S1', 'on', true) },
      { t: 'Change RB to 1 MΩ: the base current is now too small to switch the LED fully.', c: q => q.prop('RB', 'r') >= 1e6 && q.brightness('LED1') < 0.5, do: set('RB', 'r', 1e6) }],
    circuit: npnSwitch(10000) });

  les({ id: 'tr-gain', t: 'Current gain', s: 'Collector current ≈ β × base current.',
    body: ['Between off and fully on, a transistor <b>amplifies</b>: the collector current is about β (beta, the gain, here 200) times the base current.',
      'Turn the potentiometer slowly and compare the two meters: the ratio stays the same, until the transistor is fully on (saturated) and the LED’s resistor limits the current.'],
    maths: ['<div class="formula">Ic = β × Ib</div>10 µA in → 2 mA out.'],
    tasks: [{ t: 'Set the knob so the LED glows dimly (collector current under 5 mA).', c: q => q.read('AC') > 0.0005 && q.read('AC') < 0.005, do: set('VR1', 'pos', 85) },
      { t: 'Check the ratio: collector ÷ base is about 200.', c: q => q.read('AB') > 1e-6 && Math.abs(q.read('AC') / q.read('AB') - 200) < 40 && q.read('AC') < 0.012, do: () => {} }],
    circuit: { parts: [['battery9', 'B1', -14, 0, 3], ['pot', 'VR1', -8, -2, 0, { r: 1e6, pos: 50 }], ['resistor', 'RB', -2, -1, 0, { r: 100000 }], ['ammeter', 'AB', 1, 4, 0], ['npn', 'Q1', 6, -1, 0], ['ammeter', 'AC', 9, -10, 0], ['resistor', 'RC', 12, -5, 1, { r: 470 }], ['led', 'LED1', 7, -12, 0]],
      wires: [['B1.+', 'VR1.1', [[-14, -2]]], ['VR1.3', '@-6,8', [[-5, -2], [-5, 8]]], ['VR1.W', 'RB.1', [[-8, -5], [-4, -5], [-4, -1]]], ['RB.2', 'AB.+', [[2, -1]]], ['AB.−', 'Q1.B', [[0, 1], [4, 1], [4, -1]]], ['Q1.E', '@7,8', 'v'], ['@7,8', 'B1.−', [[-14, 8]]], ['Q1.C', 'AC.−', [[7, -5], [8, -5]]], ['AC.+', 'RC.1', [[10, -7], [12, -7]]], ['RC.2', '@12,-12', [[12, -3], [14, -3], [14, -12]]], ['@12,-12', 'LED1.K', [[9, -12]]], ['LED1.A', '@-14,-12', [[5, -14], [-14, -14]]], ['@-14,-12', '@-14,-2']] } });

  les({ id: 'tr-pnp', t: 'NPN and PNP', s: 'PNP is the mirror image: emitter to +, pull the base down.',
    body: ['An NPN transistor sits between the load and − and switches on when its base is pulled <i>up</i>. A <b>PNP</b> sits between + and the load and switches on when its base is pulled <i>down</i> towards −.',
      'The arrow on the symbol always points the way conventional current flows through the emitter.'],
    maths: ['PNP: on when the base is about 0.65 V below the emitter.'],
    tasks: [{ t: 'Press the button to pull the base low.', c: q => q.lit('LED1'), do: set('SW1', 'pressed', true) }],
    circuit: SL.INFO.pnp.demo() });

  les({ id: 'tr-mosfet', t: 'MOSFET: switching with voltage', s: 'The gate needs voltage, not current.',
    body: ['A MOSFET’s gate is insulated: it takes practically no current. Above its threshold voltage (about 2 V) the drain-source path opens.',
      'Because the gate is insulated, it remembers its charge: always add a pull-down resistor so it turns off when nothing drives it. MOSFETs switch big loads like motors with very little loss.'],
    maths: ['Gate current ≈ 0. Gate voltage needed: > 2 V (threshold), better 5 V+.'],
    tasks: [{ t: 'Press the button to run the motor.', c: q => q.rt('M1').w > 20, do: set('SW1', 'pressed', true), wait: 1 },
      { t: 'Release: the 100 kΩ pull-down empties the gate and the motor stops.', c: q => q.done(0) && !q.prop('SW1', 'pressed') && q.rt('Q1').Id < 0.001, do: set('SW1', 'pressed', false) }],
    circuit: SL.INFO.nmos.demo() });

  les({ id: 'tr-touch', t: 'Touch switch', s: 'Your skin plus a Darlington pair lights an LED.',
    body: ['Skin conducts, just badly: about a megohm. Only microamps get through your finger — far too little for an LED.',
      'A <b>Darlington</b> pair is two transistors where the first feeds the second; their gains multiply (≈ 20 000), so microamps become milliamps.'],
    maths: ['9 µA × 20 000 = 180 mA possible — plenty.'],
    tasks: [{ t: 'Touch and hold the pad.', c: q => q.lit('LED1'), do: set('T1', 'pressed', true) }],
    circuit: SL.INFO.touch.demo() });

  les({ id: 'tr-not', t: 'Turn it round: NOT', s: 'A transistor across the LED switches it off.',
    body: ['Put the transistor beside the LED instead of in line with it. When the transistor turns on, it steals the current and the LED goes dark.',
      'The output is the opposite of the input: an <b>inverter</b>, or NOT gate. All logic gates were once built from transistors like this.'],
    maths: ['Input 1 → output 0. Input 0 → output 1.'],
    tasks: [{ t: 'Switch the input on: the LED goes off.', c: q => q.prop('S1', 'on') && !q.lit('LED1'), do: set('S1', 'on', true) }],
    circuit: { parts: [['battery9', 'B1', -12, 0, 3], ['switch', 'S1', -6, 0, 0], ['resistor', 'RB', 0, 0, 0, { r: 10000 }], ['npn', 'Q1', 4, 0, 0], ['resistor', 'RC', 5, -8, 1, { r: 1000 }], ['led', 'LED1', 10, -2, 1, { color: 'green' }]],
      wires: [['B1.+', 'S1.1', [[-12, 0]]], ['S1.2', 'RB.1'], ['RB.2', 'Q1.B'], ['Q1.C', 'RC.2', 'v'], ['RC.1', '@5,-12', 'v'], ['@5,-12', '@-12,-12'], ['@-12,-12', '@-12,-2'], ['RC.2', 'LED1.A', [[10, -4]]], ['LED1.K', '@10,6', 'v'], ['Q1.E', '@5,6', 'v'], ['@5,6', 'B1.−', [[-12, 6]]], ['@10,6', '@5,6']] } });

  les({ id: 'tr-relaydrive', t: 'Driving a relay', s: 'A transistor gives the coil its current — and a diode catches the spike.',
    body: ['Chips cannot drive a relay coil directly. A transistor does the heavy lifting.',
      'When the transistor turns off, the coil’s field collapses and makes a spike. The diode across the coil (band to +) catches it and saves the transistor.'],
    maths: ['Coil 120 Ω on 9 V: 75 mA collector current, base needs only about 0.4 mA.'],
    tasks: [{ t: 'Press the button: the relay clicks and the lamp turns on.', c: q => q.rt('K1').on && q.lit('LP1'), do: set('SW1', 'pressed', true) }],
    circuit: { parts: [['battery9', 'B1', -14, 0, 3], ['button', 'SW1', -8, 0, 0], ['resistor', 'RB', -2, 0, 0, { r: 4700 }], ['npn', 'Q1', 2, 0, 0], ['relay', 'K1', 6, -9, 0], ['diode', 'D1', 1, -9, 3], ['lamp', 'LP1', 14, -4, 1, { v: 9, w: 0.5 }]],
      wires: [['B1.+', 'SW1.1', [[-14, 0]]], ['SW1.2', 'RB.1'], ['RB.2', 'Q1.B'], ['Q1.C', 'K1.coil−', [[3, -7]]], ['K1.coil+', '@3,-14', [[3, -11]]], ['@3,-14', '@-14,-14'], ['@-14,-14', 'B1.+'], ['D1.K', '@1,-11', 'v'], ['@1,-11', '@3,-11'], ['D1.A', '@1,-7', 'v'], ['@1,-7', '@3,-7'], ['K1.COM', '@9,-14', [[9, -9]]], ['@9,-14', '@3,-14'], ['K1.NO', 'LP1.1', [[14, -11]]], ['LP1.2', '@14,6', 'v'], ['Q1.E', '@3,6', 'v'], ['@3,6', 'B1.−', [[-14, 6]]], ['@14,6', '@3,6']] } });

  les({ id: 'tr-astable', t: 'Two flashing LEDs', s: 'Two transistors and two capacitors take turns forever.',
    body: ['This classic circuit is an <b>astable multivibrator</b>. Each transistor’s collector is linked to the other’s base through a capacitor.',
      'When one transistor switches on, its capacitor yanks the other’s base down and holds it off until the capacitor recharges through its base resistor. Then they swap. The LEDs blink alternately on their own.'],
    maths: ['Each half lasts about 0.7 × R × C: 0.7 × 47 kΩ × 22 µF ≈ 0.7 s.'],
    tasks: [{ t: 'Watch both LEDs take turns.', c: q => q.ever('LED1') && q.ever('LED2') && q.t > 2, do: () => {}, wait: 3 },
      { t: 'Make it faster: change both capacitors to 10 µF.', c: q => q.prop('C1', 'c') <= 1.1e-5 && q.prop('C2', 'c') <= 1.1e-5, do: q => { q.set('C1', 'c', 10e-6); q.set('C2', 'c', 10e-6); } }],
    circuit: { parts: [['battery9', 'B1', -16, 2, 3], ['led', 'LED1', -8, -10, 1], ['resistor', 'R1', -8, -4, 1, { r: 470 }], ['resistor', 'R2', -3, -8, 1, { r: 47000 }], ['resistor', 'R3', 3, -8, 1, { r: 47000 }], ['resistor', 'R4', 8, -4, 1, { r: 470 }], ['led', 'LED2', 8, -10, 1, { color: 'green' }], ['elcap', 'C1', -4, -1, 0, { c: 22e-6 }], ['elcap', 'C2', 4, -1, 2, { c: 22e-6 }], ['npn', 'Q1', -9, 4, 0, {}, true], ['npn', 'Q2', 9, 4, 0]],
      wires: [['B1.+', '@-16,-14'], ['@-16,-14', '@8,-14'], ['LED1.A', '@-8,-14', 'v'], ['LED2.A', '@8,-14', 'v'], ['R2.1', '@-3,-14', 'v'], ['R3.1', '@3,-14', 'v'], ['LED1.K', 'R1.1'], ['LED2.K', 'R4.1'], ['R1.2', 'Q1.C'], ['R4.2', 'Q2.C'], ['C1.+', '@-8,-1'], ['C2.+', '@8,-1'], ['C1.−', 'R3.2', [[2, -1], [2, -4], [3, -4]]], ['C2.−', 'R2.2', [[-2, -1], [-2, -4], [-3, -4]]], ['R3.2', 'Q2.B', [[3, 4]]], ['R2.2', 'Q1.B', [[-3, 4]]], ['Q1.E', '@-10,10', 'v'], ['Q2.E', '@10,10', 'v'], ['@-10,10', '@10,10'], ['@-10,10', 'B1.−', [[-16, 10]]]] } });

  /* ============================== 8. SENSORS ============================== */
  ch('sensors', 'Sensors', 'Light, heat, magnets and sunshine turned into signals.');

  les({ id: 'sen-ldr', t: 'Light sensor (LDR)', s: 'Its resistance falls as the light grows.',
    body: ['A light-dependent resistor conducts better the more light falls on it: about 1 MΩ in the dark, a few hundred ohms in bright light.',
      'In series with an LED it acts like an automatic dimmer: the brighter the room, the brighter the LED. Useful? Not very — the next lesson turns it round.'],
    maths: ['Dark: 9 V ÷ 1 MΩ ≈ 9 µA (LED off). Bright: about 15 mA.'],
    tasks: [{ t: 'Make it dark (light below 15 %).', c: q => q.prop('LDR1', 'light') < 15 && !q.lit('LED1'), do: set('LDR1', 'light', 5) },
      { t: 'Make it bright (over 85 %).', c: q => q.prop('LDR1', 'light') > 85 && q.lit('LED1'), do: set('LDR1', 'light', 95) }],
    circuit: SL.INFO.ldr.demo() });

  const nightLight = (top, bottom, extra) => ({ parts: [['battery9', 'B1', -14, 0, 3], top, bottom, ['resistor', 'RB', -2, 0, 0, { r: 10000 }], ['npn', 'Q1', 2, 0, 0], ['resistor', 'RC', 3, -8, 1, { r: 470 }], ['led', 'LED1', 7, -12, 0, { color: 'white' }]].concat(extra || []),
    wires: [['B1.+', top[1] + '.1', [[-14, -12], [-6, -12]]], [top[1] + '.2', bottom[1] + '.1', 'v'], [top[1] + '.2', 'RB.1', [[-6, 0]]], ['RB.2', 'Q1.B'], ['Q1.C', 'RC.2', 'v'], ['RC.1', 'LED1.K', [[3, -12]]], ['LED1.A', '@9,-14', [[9, -12]]], ['@9,-14', '@-14,-14'], ['@-14,-14', '@-14,-12'], [bottom[1] + '.2', '@-6,8', 'v'], ['@-6,8', 'B1.−', [[-14, 8]]], ['Q1.E', '@3,8', 'v'], ['@3,8', '@-6,8']] });

  les({ id: 'sen-night', t: 'Night light', s: 'LDR at the bottom of a divider: dark → transistor on.',
    body: ['Put the LDR at the bottom of a voltage divider and feed the middle to a transistor’s base.',
      'In daylight the LDR’s resistance is low, so the middle is near 0 V and the transistor is off. As it gets dark the LDR’s resistance soars, the middle rises above 0.65 V and the LED turns on — all by itself.'],
    maths: ['Middle voltage = 9 × R(LDR) ÷ (10k + R(LDR)).'],
    tasks: [{ t: 'Daylight: LED off.', c: q => q.prop('LDR1', 'light') > 60 && !q.lit('LED1'), do: set('LDR1', 'light', 80) },
      { t: 'Slide the light down until the LED comes on.', c: q => q.prop('LDR1', 'light') < 50 && q.lit('LED1'), do: set('LDR1', 'light', 10) }],
    circuit: nightLight(['resistor', 'R1', -6, -8, 1, { r: 10000 }], ['ldr', 'LDR1', -6, 4, 1, { light: 80 }]) });

  les({ id: 'sen-thermistor', t: 'Temperature sensor', s: 'A thermistor’s resistance falls as it warms.',
    body: ['An NTC thermistor is a resistor that drops in value as it gets hotter: 10 kΩ at 25 °C, about 3.6 kΩ at 50 °C.',
      'With an ammeter in series you can watch the current climb as you heat it.'],
    maths: ['R(T) = R25 × e^(B × (1/T − 1/298)), T in kelvin.'],
    tasks: [{ t: 'Heat it to 80 °C or more.', c: q => q.prop('TH1', 'temp') >= 80, do: set('TH1', 'temp', 90) },
      { t: 'Cool it below 0 °C: the current drops a lot.', c: q => q.prop('TH1', 'temp') < 0, do: set('TH1', 'temp', -10) }],
    circuit: SL.INFO.thermistor.demo() });

  les({ id: 'sen-heat', t: 'Heat alarm', s: 'Sensor moved to the top of the divider: hot → alarm.',
    body: ['Swap the positions: thermistor at the top, fixed resistor at the bottom. When it heats up, the thermistor’s resistance falls, the middle rises and the transistor sounds the buzzer.',
      'The same circuit with an LDR on top would detect light instead of darkness.'],
    maths: ['At 25 °C: 9 × 2.4k ÷ (10k + 2.4k) ≈ 1.7 V… choose values so it only trips when hot.'],
    tasks: [{ t: 'Heat the thermistor until the alarm sounds.', c: q => q.rt('BZ1').on, do: set('TH1', 'temp', 90) }],
    circuit: (() => { const c = nightLight(['thermistor', 'TH1', -6, -8, 1, { temp: 25, r: 10000 }], ['resistor', 'R1', -6, 4, 1, { r: 1000 }]); c.parts[5] = ['resistor', 'RC', 3, -8, 1, { r: 10 }]; c.parts[6] = ['buzzer', 'LED1', 7, -12, 2]; c.parts.find(p => p[1] === 'LED1')[1] = 'BZ1'; c.wires = c.wires.map(w => w.map(x => typeof x === 'string' ? x.replace('LED1.K', 'BZ1.−').replace('LED1.A', 'BZ1.+') : x)); return c; })() });

  les({ id: 'sen-trim', t: 'Adjustable night light', s: 'A trimmer sets exactly how dark it must get.',
    body: ['Real sensor circuits need adjusting: every LDR is a little different and every room has different light. Replacing the fixed top resistor with a <b>trimmer</b> lets you set the switching point.',
      'Turn the trimmer so the LED comes on at dusk (around 30 % light) but not before.'],
    maths: ['Bigger top resistance → the middle needs a darker LDR to reach 0.65 V.'],
    tasks: [{ t: 'With light at 30 %, adjust the trimmer until the LED just turns on.', c: q => Math.abs(q.prop('LDR1', 'light') - 30) <= 5 && q.lit('LED1'), do: q => { q.set('LDR1', 'light', 30); q.set('VR1', 'pos', 20); } },
      { t: 'Check at 60 % light the LED stays off.', c: q => q.done(0) && q.prop('LDR1', 'light') >= 55 && !q.lit('LED1'), do: set('LDR1', 'light', 70) }],
    circuit: (() => { const c = nightLight(['trimmer', 'VR1', -6, -8, 1, { r: 100000, pos: 50 }], ['ldr', 'LDR1', -6, 4, 1, { light: 30 }]); c.wires[1] = ['VR1.3', 'LDR1.1', 'v']; c.wires[2] = ['VR1.3', 'RB.1', [[-6, 0]]]; c.wires.push(['VR1.W', '@-6,-8']); c.wires.push(['@-6,-8', '@-6,-6']); return c; })() });

  les({ id: 'sen-hall', t: 'Hall-effect sensor', s: 'A chip that feels magnets.',
    body: ['A Hall-effect sensor contains a thin slice of semiconductor. A magnetic field pushes the current in it sideways and makes a tiny voltage, which the chip amplifies and turns into a clean on/off output.',
      'This one pulls its output low when a magnet comes near — so the LED from + to OUT lights up.'],
    maths: [],
    tasks: [{ t: 'Bring the magnet near (tap the sensor).', c: q => q.lit('LED1'), do: set('H1', 'magnet', true) }],
    circuit: SL.INFO.hall.demo() });

  les({ id: 'sen-solar', t: 'Solar power', s: 'Light in, current out.',
    body: ['A solar cell makes current from light. Its current is proportional to the light; its voltage stays around 0.5 V per cell.',
      'Slide the light and watch the motor change speed. Clouds are a solar panel’s enemy.'],
    maths: ['Power = V × I. A 3 V, 100 mA panel gives 0.3 W in full sun.'],
    tasks: [{ t: 'Turn the light up to 100 %.', c: q => q.prop('PV1', 'light') >= 95, do: set('PV1', 'light', 100) },
      { t: 'Cover the panel (under 10 %): the motor stops.', c: q => q.prop('PV1', 'light') < 10, do: set('PV1', 'light', 0) }],
    circuit: SL.INFO.solar.demo() });

  /* ============================== 9. OP-AMPS ============================== */
  ch('opamps', 'Op-amps & comparators', 'Comparing, following, amplifying, switching with hysteresis.');

  const opBase = (extraParts, extraWires) => ({ parts: [['battery9', 'B1', -14, 0, 3], ['opamp', 'U1', 2, 0, 0]].concat(extraParts),
    wires: [['B1.+', '@-14,-12'], ['@-14,-12', '@2,-12'], ['@2,-12', 'U1.V+'], ['B1.−', '@-14,10'], ['@-14,10', '@2,10'], ['@2,10', 'U1.V−']].concat(extraWires) });

  les({ id: 'op-compare', t: 'An op-amp compares', s: 'Output high if + is above −, low if not.',
    body: ['An op-amp has two inputs, + and −, and one output. Without anything else connected it is a <b>comparator</b>: if + is higher than −, the output goes to the top rail; if lower, to the bottom rail.',
      'Here the − input sits at half the supply (4.5 V, from a divider). The knob sets the + input.'],
    maths: ['+ > − → output ≈ 9 V. + < − → output ≈ 0 V.'],
    tasks: [{ t: 'Turn the knob until the LED turns on.', c: q => q.lit('LED1'), do: set('VR1', 'pos', 20) },
      { t: 'Turn it back below the middle: LED off.', c: q => q.done(0) && !q.lit('LED1'), do: set('VR1', 'pos', 80) }],
    circuit: opBase([['pot', 'VR1', -8, 1, 1, { pos: 70 }], ['resistor', 'R1', -4, -5, 1, { r: 10000 }], ['resistor', 'R2', -4, 5, 1, { r: 10000 }], ['resistor', 'R3', 8, 2, 1, { r: 470 }], ['led', 'LED1', 8, 8, 1]],
      [['VR1.1', '@-8,-12', 'v'], ['VR1.3', '@-8,10', 'v'], ['VR1.W', 'U1.+', [[-10, 1], [-10, 3], [-2, 3], [-2, 1]]], ['R1.1', '@-4,-12', 'v'], ['R2.2', '@-4,10', 'v'], ['R1.2', 'R2.1'], ['R1.2', 'U1.−', [[-4, -1]]], ['U1.out', 'R3.1', [[8, 0]]], ['R3.2', 'LED1.A'], ['LED1.K', '@8,10', 'v'], ['@8,10', '@2,10']]) });

  les({ id: 'op-follower', t: 'Voltage follower', s: 'Output wired to −: the output copies the + input.',
    body: ['Connect the output straight back to the − input. Now the op-amp pushes its output until its two inputs match — so the output simply <b>follows</b> the + input.',
      'Why bother? The input takes almost no current, while the output can drive a load. It is a buffer.'],
    maths: ['Vout = V+ (gain = 1).'],
    tasks: [{ t: 'Set the knob so the output is about 3 V.', c: q => Math.abs(q.read('V1') - 3) < 0.25, do: set('VR1', 'pos', 67) },
      { t: 'Set about 6 V.', c: q => Math.abs(q.read('V1') - 6) < 0.25, do: set('VR1', 'pos', 33) }],
    circuit: opBase([['pot', 'VR1', -8, 1, 1, { pos: 50 }], ['voltmeter', 'V1', 10, 4, 0]],
      [['VR1.1', '@-8,-12', 'v'], ['VR1.3', '@-8,10', 'v'], ['VR1.W', 'U1.+', [[-10, 1], [-10, 3], [-2, 3], [-2, 1]]], ['U1.out', 'U1.−', [[6, 0], [6, -4], [-2, -4], [-2, -1]]], ['U1.out', 'V1.+', [[11, 0]]], ['V1.−', '@9,10', 'v'], ['@9,10', '@2,10']]) });

  les({ id: 'op-gain', t: 'Amplifier with gain', s: 'Feed back only part of the output and it amplifies.',
    body: ['Feed back only a fraction of the output, through a divider of two resistors. To make its inputs match, the op-amp must push its output higher: it <b>amplifies</b>.',
      'With R1 = 10 kΩ and R2 = 10 kΩ the gain is 2: 1 V in gives 2 V out.'],
    maths: ['<div class="formula">Gain = 1 + R1 ÷ R2</div>'],
    tasks: [{ t: 'Set the input to about 2 V (meter V2) and read the output (V1).', c: q => Math.abs(q.read('V2') - 2) < 0.2 && Math.abs(q.read('V1') - 4) < 0.4, do: set('VR1', 'pos', 78) },
      { t: 'Make the gain 3: change R1 to 20 kΩ.', c: q => Math.abs(q.prop('R1', 'r') - 20000) < 1, do: set('R1', 'r', 20000) }],
    circuit: opBase([['pot', 'VR1', -8, 1, 1, { pos: 80 }], ['resistor', 'R1', 4, -6, 0, { r: 10000 }], ['resistor', 'R2', -3, -4, 1, { r: 10000 }], ['voltmeter', 'V1', 12, 4, 0], ['voltmeter', 'V2', -10, 6, 0, {}, false]],
      [['VR1.1', '@-8,-12', 'v'], ['VR1.3', '@-8,10', 'v'], ['VR1.W', 'U1.+', [[-10, 1], [-10, 3], [-2, 3], [-2, 1]]], ['U1.−', 'R2.2', [[-3, -1]]], ['R2.1', '@-3,-6', 'v'], ['R2.1', 'R1.1', [[-3, -8], [2, -8], [2, -6]]], ['R1.2', '@7,0', [[7, -6]]], ['U1.out', 'V1.+', [[13, 0]]], ['V1.−', '@11,10', 'v'], ['@11,10', '@2,10'], ['V2.+', '@-9,3', 'v'], ['V2.−', '@-11,10', 'v'], ['@-11,10', '@-8,10']].map(w => w)) });

  les({ id: 'op-nightlight', t: 'Comparator night light', s: 'A sharp switch-over at a level you choose.',
    body: ['The transistor night light switches gradually. A comparator switches cleanly: the LDR divider goes to one input, a reference voltage from a trimmer to the other.',
      'When the light level crosses the reference, the output snaps from one rail to the other.'],
    maths: [],
    tasks: [{ t: 'Turn the light down until the LED switches on.', c: q => q.lit('LED1'), do: set('LDR1', 'light', 10) },
      { t: 'And up again until it switches off.', c: q => q.done(0) && !q.lit('LED1'), do: set('LDR1', 'light', 80) }],
    circuit: (() => { const c = opBase([['resistor', 'R1', -8, -5, 1, { r: 10000 }], ['ldr', 'LDR1', -8, 5, 1, { light: 70 }], ['trimmer', 'VR1', -3, 5, 1, { r: 10000, pos: 50 }], ['resistor', 'R3', 8, 2, 1, { r: 470 }], ['led', 'LED1', 8, 8, 1, { color: 'white' }]],
      [['R1.1', '@-8,-12', 'v'], ['R1.2', 'LDR1.1'], ['LDR1.2', '@-8,10', 'v'], ['R1.2', 'U1.+', [[-6, -1], [-6, 3], [-2, 3], [-2, 1]]], ['VR1.1', '@-3,-12', [[-3, -2], [-4, -2], [-4, -12]]], ['VR1.3', '@-3,10', 'v'], ['VR1.W', 'U1.−', [[-1, 5], [-1, -1]]], ['U1.out', 'R3.1', [[8, 0]]], ['R3.2', 'LED1.A'], ['LED1.K', '@8,10', 'v'], ['@8,10', '@2,10']]); c.parts[1] = ['comparator', 'U1', 2, 0, 0]; return c; })() });

  les({ id: 'op-schmitt', t: 'Hysteresis (Schmitt trigger)', s: 'Two thresholds stop the output chattering.',
    body: ['At dusk the light never holds quite still. A plain comparator would flick on and off with every passing cloud.',
      'Feed a little of the output back to the + input with a big resistor and the threshold moves once the output switches: the switch-on and switch-off levels are now different. That gap is called <b>hysteresis</b>.'],
    maths: ['The bigger the feedback resistor, the smaller the gap.'],
    tasks: [{ t: 'Raise the knob until the LED switches on. Note the level.', c: q => q.lit('LED1'), do: set('VR1', 'pos', 30) },
      { t: 'Lower it slowly: it stays on below the switch-on level, then switches off lower down.', c: q => q.done(0) && !q.lit('LED1'), do: set('VR1', 'pos', 85) }],
    circuit: opBase([['pot', 'VR1', -10, 1, 1, { pos: 80 }], ['resistor', 'RI', -5, 3, 0, { r: 10000 }], ['resistor', 'RF', 1, 6, 0, { r: 100000 }], ['resistor', 'R1', -2, -6, 1, { r: 10000 }], ['resistor', 'R2', -6, -4, 0, { r: 10000 }], ['resistor', 'R3', 9, 3, 1, { r: 470 }], ['led', 'LED1', 9, 8, 1]],
      [['VR1.1', '@-10,-12', 'v'], ['VR1.3', '@-10,10', 'v'], ['VR1.W', '@-12,1'], ['@-12,1', '@-12,3'], ['@-12,3', 'RI.1'], ['RI.2', 'U1.+', [[-2, 3], [-2, 1]]], ['RF.1', '@-2,6', 'v'], ['@-2,6', '@-2,3'], ['RF.2', '@6,6'], ['@6,6', '@6,0'], ['R1.1', '@-2,-12', 'v'], ['R1.2', 'U1.−', [[-2, -1]]], ['R2.2', '@-2,-4'], ['R2.1', '@-8,10', [[-8, -4]]], ['U1.out', 'R3.1', [[9, 0]]], ['R3.2', 'LED1.A', [[9, 6]]], ['LED1.K', '@9,10', 'v'], ['@9,10', '@2,10']]) });

  /* ============================== 10. THE 555 TIMER ============================== */
  ch('t555', 'The 555 timer', 'One-shots, flashers, tones and dimmers with the most famous chip.');

  // 555 wiring shared by the astable lessons
  const astable = (ra, rb, c, out, extra) => ({ parts: [['battery9', 'B1', -14, 0, 3], ['timer555', 'U1', 0, 0, 0], ['resistor', 'RA', -6, -9, 1, { r: ra }], ['resistor', 'RB', -2, -9, 0, { r: rb }], ['elcap', 'C1', -8, 5, 1, { c }]].concat(out.parts, extra || []),
    wires: [['B1.+', '@-14,-14'], ['@-14,-14', '@4,-14'], ['U1.VCC', '@-3,-14', 'v'], ['U1.RESET', '@4,-5', [[3, 5], [5, 5], [5, -5], [4, -5]]], ['@4,-5', '@4,-14'], ['RA.1', '@-6,-14', 'v'], ['RA.2', 'U1.DIS', [[-6, -5], [-1, -5]]], ['RB.1', '@-4,-5', 'v'], ['RB.2', 'U1.THR', [[1, -9]]], ['U1.THR', 'U1.TRIG', [[1, -4], [-2, -4], [-2, 4], [-1, 4]]], ['C1.+', '@-2,1', [[-8, 1]]], ['C1.−', '@-8,10', 'v'], ['@-8,10', 'B1.−', [[-14, 10]]], ['U1.GND', '@-3,10', 'v'], ['@-3,10', '@-8,10']].concat(out.wires) });
  const ledOut = { parts: [['resistor', 'R3', 6, 6, 0, { r: 470 }], ['led', 'LED1', 10, 8, 1]], wires: [['U1.OUT', 'R3.1', [[1, 6]]], ['R3.2', '@10,6'], ['@10,6', 'LED1.A'], ['LED1.K', '@10,10', 'v'], ['@10,10', '@-3,10']] };

  les({ id: 't555-oneshot', t: 'One-shot timer', s: 'Press once: the output stays high for a set time.',
    body: ['The 555 is a timer on a chip — one of the most used chips ever made. Inside are two comparators, a memory (flip-flop) and a discharge switch.',
      'In <b>monostable</b> mode a short press on TRIG starts it: the output goes high and the capacitor starts charging through R. When it reaches ⅔ of the supply, the output drops and the capacitor is emptied, ready for the next press.'],
    maths: ['<div class="formula">t = 1.1 × R × C</div>1.1 × 100 kΩ × 22 µF ≈ 2.4 s.'],
    tasks: [{ t: 'Tap the button: the LED stays on for about 2 seconds.', c: q => q.ever('LED1'), do: q => { q.set('SW1', 'pressed', true); q.wait(0.1); q.set('SW1', 'pressed', false); }, wait: 0.5 },
      { t: 'Double the capacitor to 47 µF for a longer pulse.', c: q => q.prop('C1', 'c') >= 4.5e-5, do: set('C1', 'c', 47e-6) }],
    circuit: { parts: [['battery9', 'B1', -14, 0, 3], ['timer555', 'U1', 0, 0, 0], ['resistor', 'RT', -2, -9, 1, { r: 100000 }], ['elcap', 'C1', -8, 2, 1, { c: 22e-6 }], ['resistor', 'RP', -11, -6, 1, { r: 10000 }], ['button', 'SW1', -11, 6, 1]].concat(ledOut.parts),
      wires: [['B1.+', '@-14,-14'], ['@-14,-14', '@4,-14'], ['U1.VCC', '@-3,-14', 'v'], ['U1.RESET', '@4,-5', [[3, 5], [5, 5], [5, -5], [4, -5]]], ['@4,-5', '@4,-14'], ['RT.1', '@-2,-14', 'v'], ['RT.2', 'U1.DIS', [[-2, -5], [-1, -5]]], ['U1.DIS', 'U1.THR', [[-1, -4], [1, -4]]], ['C1.+', '@-8,-4', 'v'], ['@-8,-4', '@-1,-4'], ['C1.−', '@-8,10', 'v'], ['RP.1', '@-11,-14', 'v'], ['RP.2', 'SW1.1'], ['RP.2', 'U1.TRIG', [[-11, 3], [-1, 3]]], ['SW1.2', '@-11,10', 'v'], ['@-11,10', 'B1.−', [[-14, 10]]], ['@-8,10', '@-11,10'], ['U1.GND', '@-3,10', 'v'], ['@-3,10', '@-8,10']].concat(ledOut.wires) });

  les({ id: 't555-flash', t: 'Flasher', s: 'Wired to restart itself, the 555 never stops.',
    body: ['Join TRIG to THR and add a second resistor and the 555 restarts itself every time: it is <b>astable</b>. The capacitor charges through RA + RB to ⅔ VCC, discharges through RB to ⅓ VCC, and repeats.',
      'The output is a square wave: the LED flashes on its own. The scope shows the capacitor’s saw-tooth.'],
    maths: ['<div class="formula">f ≈ 1.44 ÷ ((RA + 2·RB) × C)</div>1.44 ÷ ((1k + 2 × 47k) × 10 µF) ≈ 1.5 Hz.'],
    tasks: [{ t: 'Watch the LED flash by itself.', c: q => q.ever('LED1') && q.t > 1.5 && q.rt('U1').f > 0.5, do: () => {}, wait: 2 },
      { t: 'Make it flash about twice as fast: halve the capacitor (4.7 µF).', c: q => q.prop('C1', 'c') <= 5e-6, do: set('C1', 'c', 4.7e-6) }],
    circuit: astable(1000, 47000, 10e-6, ledOut, [['scope', 'SC1', -20, -2, 0, { tb: 5, vd: 2 }]]) });

  les({ id: 't555-duty', t: 'Duty cycle', s: 'Long on, short off — set by the two resistors.',
    body: ['The output is high while the capacitor charges through RA + RB and low while it discharges through RB alone. So the high part is always a little longer.',
      'Make RA much bigger than RB and the LED is on most of the time: a long <b>duty cycle</b>.'],
    maths: ['High time = 0.69 (RA + RB) C. Low time = 0.69 RB C.'],
    tasks: [{ t: 'Set RA to 100 kΩ: long flashes, short gaps.', c: q => q.prop('RA', 'r') >= 100000, do: set('RA', 'r', 100000), wait: 2 }],
    circuit: astable(1000, 22000, 10e-6, ledOut) });

  les({ id: 't555-tone', t: 'Tone generator', s: 'Make it fast enough and you hear it.',
    body: ['Shrink the capacitor and the 555 switches thousands of times a second — far too fast to see, just right to hear.',
      'Turn on sound (speaker icon) and change RB to play different notes. A 555 like this is the heart of many sirens and toy keyboards.'],
    maths: ['10 nF, 1 kΩ, 68 kΩ: f ≈ 1.44 ÷ (137 kΩ × 10 nF) ≈ 1 kHz.'],
    tasks: [{ t: 'Turn sound on and listen. Then change RB to 33 kΩ: a higher note.', c: q => q.prop('RB', 'r') <= 34000 && q.rt('U1').f > 1000, do: set('RB', 'r', 33000), wait: 0.3 }],
    circuit: astable(1000, 68000, 10e-9, { parts: [['elcap', 'C2', 6, 6, 0, { c: 100e-6 }], ['speaker', 'SPK1', 10, 8, 1]], wires: [['U1.OUT', 'C2.+', [[1, 6]]], ['C2.−', '@10,6'], ['@10,6', 'SPK1.1'], ['SPK1.2', '@10,10', 'v'], ['@10,10', '@-3,10']] }) });

  les({ id: 't555-pwm', t: 'PWM dimmer', s: 'Switch fast; vary the on-time to dim.',
    body: ['A resistor dims an LED by wasting power as heat. <b>Pulse-width modulation</b> (PWM) switches the LED fully on and off hundreds of times a second; your eye sees the average.',
      'Two diodes let the potentiometer set the charge and discharge times separately: turn it and the on-time changes while the frequency stays about the same.'],
    maths: ['Brightness ≈ duty cycle. 25 % on = a quarter brightness.'],
    tasks: [{ t: 'Turn the knob to one end, then the other: watch the LED dim and brighten.', c: q => q.prop('VR1', 'pos') < 15 || q.prop('VR1', 'pos') > 85, do: set('VR1', 'pos', 95), wait: 0.3 }],
    circuit: { parts: [['battery9', 'B1', -14, 0, 3], ['timer555', 'U1', 0, 0, 0], ['resistor', 'RA', -4, -11, 0, { r: 1000 }], ['pot', 'VR1', -6, -6, 1, { r: 100000, pos: 50 }], ['diode', 'D1', -10, -2, 3], ['diode', 'D2', -6, 0, 1], ['capacitor', 'C1', -8, 7, 1, { c: 100e-9 }], ['scope', 'SC1', 16, -2, 0, { tb: 0.01, vd: 5 }]].concat(ledOut.parts),
      wires: [['B1.+', '@-14,-14'], ['@-14,-14', '@4,-14'], ['U1.VCC', '@-3,-14', 'v'], ['U1.RESET', '@4,-5', [[3, 5], [5, 5], [5, -5], [4, -5]]], ['@4,-5', '@4,-14'], ['RA.1', '@-6,-14', [[-6, -11]]], ['RA.2', 'U1.DIS', [[-1, -11]]], ['VR1.W', '@-1,-6'], ['VR1.1', 'D1.K', [[-10, -8]]], ['VR1.3', 'D2.A'], ['D1.A', '@-10,3', 'v'], ['D2.K', '@-6,3', 'v'], ['@-10,3', '@-6,3'], ['@-6,3', 'U1.TRIG', [[-1, 3]]], ['U1.TRIG', 'U1.THR', [[-2, 3], [-2, -4], [1, -4]]], ['C1.1', '@-8,3', 'v'], ['C1.2', '@-8,10', 'v'], ['@-8,10', 'B1.−', [[-14, 10]]], ['U1.GND', '@-3,10', 'v'], ['@-3,10', '@-8,10'], ['SC1.CH1', '@14,6', [[14, 1]]], ['@14,6', '@10,6'], ['SC1.GND', '@18,10', 'v'], ['@18,10', '@10,10']].concat(ledOut.wires) });

  /* ============================== 11. LOGIC ============================== */
  ch('logic', 'Logic & digital', 'Gates, NAND, latches, flip-flops, counters, displays, adding.');

  const gate2 = (g, extra) => { const d = SL.gateDemo(g); if (extra) { d.parts.push(...extra.parts); d.wires.push(...extra.wires); } return d; };

  les({ id: 'logic-gates', t: 'Logic gates', s: 'Tiny decision makers: AND, OR, NOT…',
    body: ['A logic gate looks at its inputs, each either <b>1</b> (high voltage) or <b>0</b> (about 0 V), and decides its output by a fixed rule.',
      'AND: 1 only if all inputs are 1. OR: 1 if any input is 1. NOT: the opposite. Here the switches feed an AND gate, and the LED shows its output.',
      'Select the gate and change its type in the properties to try others — or drag a new gate in.'],
    maths: ['AND truth table: 00→0, 01→0, 10→0, 11→1.'],
    tasks: [{ t: 'Turn on only one switch: the LED stays off.', c: q => (q.prop('S1', 'on') !== q.prop('S2', 'on')) && !q.lit('LED1'), do: set('S1', 'on', true) },
      { t: 'Turn on both.', c: q => q.lit('LED1'), do: q => { q.set('S1', 'on', true); q.set('S2', 'on', true); } }],
    circuit: gate2('and') });

  les({ id: 'logic-truth', t: 'Truth tables: XOR', s: 'Write down every input combination.',
    body: ['A truth table lists every input combination and the output. With two inputs there are four rows: 00, 01, 10 and 11.',
      'XOR (exclusive or) gives 1 when the inputs are <i>different</i>. Try all four rows.'],
    maths: ['XOR: 00→0, 01→1, 10→1, 11→0.'],
    tasks: [{ t: 'Find a row with output 1.', c: q => q.lit('LED1'), do: set('S1', 'on', true) },
      { t: 'Find the row 11. What is the output?', c: q => q.prop('S1', 'on') && q.prop('S2', 'on') && !q.lit('LED1'), do: q => { q.set('S1', 'on', true); q.set('S2', 'on', true); } }],
    circuit: gate2('xor') });

  les({ id: 'logic-nand', t: 'NAND builds everything', s: 'Join a NAND’s inputs and it becomes NOT.',
    body: ['NAND is AND with the answer inverted. Remarkably, every other gate can be made from NANDs alone — so a whole computer could be built from one kind of gate.',
      'Tie both inputs of a NAND together and it becomes a NOT gate. Two NANDs in a row make AND.'],
    maths: ['NAND(A, A) = NOT A.'],
    tasks: [{ t: 'Switch on: the first NAND acts as NOT (probe P1 = 0).', c: q => q.prop('S1', 'on') && q.state('P1') === 0, do: set('S1', 'on', true) },
      { t: 'The second NAND inverts again: P2 = 1, like a buffer.', c: q => q.prop('S1', 'on') && q.state('P2') === 1, do: () => {} }],
    circuit: { parts: [['rail', 'VCC1', -14, -8, 0, { v: 5 }], ['switch', 'S1', -8, -4, 0], ['nand', 'G1', 0, -4, 0], ['nand', 'G2', 8, -4, 0], ['logicprobe', 'P1', 4, 2, 0], ['logicprobe', 'P2', 12, 2, 0], ['ground', 'GND1', -10, 6, 0]],
      wires: [['VCC1.+', 'S1.1', [[-14, -4]]], ['S1.2', 'G1.A', [[-4, -4], [-4, -5]]], ['G1.A', 'G1.B', [[-3, -5], [-3, -3]]], ['G1.Y', 'G2.A', [[4, -4], [4, -5]]], ['G2.A', 'G2.B', [[5, -5], [5, -3]]], ['P1.IN', '@4,-4'], ['P2.IN', '@12,-4', 'v'], ['@12,-4', 'G2.Y']] } });

  les({ id: 'logic-level', t: 'What counts as a 1', s: 'High above 60 %, low below 40 % — and a grey zone in between.',
    body: ['A 1 does not have to be exactly 5 V. Logic chips accept anything near the top as 1 and anything near the bottom as 0.',
      'In between is a forbidden zone: the input might read either way. Turn the knob slowly and watch the probe show “?” in the middle.'],
    maths: ['With a 5 V supply: above 3 V → 1, below 2 V → 0.'],
    tasks: [{ t: 'Find the zone where the probe shows “?”.', c: q => q.state('P1') === -1, do: set('VR1', 'pos', 50) },
      { t: 'Set a clean 1.', c: q => q.state('P1') === 1 && q.lit('LED1'), do: set('VR1', 'pos', 10) }],
    circuit: { parts: [['rail', 'VCC1', -12, -8, 0, { v: 5 }], ['pot', 'VR1', -8, -2, 1, { pos: 80 }], ['buffer', 'G1', 0, -2, 0], ['logicprobe', 'P1', -3, 4, 0], ['resistor', 'R1', 6, -2, 0, { r: 330 }], ['led', 'LED1', 12, -2, 0], ['ground', 'GND1', -8, 6, 0], ['ground', 'GND2', 16, 2, 0]],
      wires: [['VCC1.+', 'VR1.1', [[-12, -5], [-8, -5]]], ['VR1.3', 'GND1.GND'], ['VR1.W', 'G1.A', [[-10, -2], [-10, -6], [-3, -6], [-3, -2]]], ['P1.IN', '@-3,-2'], ['G1.Y', 'R1.1'], ['R1.2', 'LED1.A'], ['LED1.K', 'GND2.GND', [[16, -2]]]] } });

  les({ id: 'logic-latch', t: 'A latch that remembers', s: 'Two NAND gates holding each other.',
    body: ['Feed two NAND gates’ outputs back into each other’s inputs and they hold their state: an <b>SR latch</b>, the simplest memory.',
      'Press SET and the output goes to 1 — and stays there after you let go. Press RESET to clear it. The buttons pull an input <i>low</i> to act.'],
    maths: ['This is one bit of memory. Computers hold billions.'],
    tasks: [{ t: 'Press SET (S): the LED turns on and stays on.', c: q => q.ever2('SET') && !q.prop('SET', 'pressed') && q.lit('LED1'), do: q => { q.set('SET', 'pressed', true); q.wait(0.1); q.set('SET', 'pressed', false); } },
      { t: 'Press RESET (R): it turns off.', c: q => q.done(0) && !q.lit('LED1'), do: q => { q.set('RST', 'pressed', true); q.wait(0.1); q.set('RST', 'pressed', false); } }],
    circuit: { parts: [['rail', 'VCC1', -14, -12, 0, { v: 5 }], ['resistor', 'R1', -8, -8, 1, { r: 10000 }], ['resistor', 'R2', -4, -8, 1, { r: 10000 }], ['button', 'SET', -8, 2, 1], ['button', 'RST', -4, 2, 1], ['nand', 'G1', 6, -6, 0], ['nand', 'G2', 6, 2, 0], ['resistor', 'R3', 13, -6, 0, { r: 330 }], ['led', 'LED1', 18, -2, 1], ['ground', 'GND1', -6, 8, 0], ['ground', 'GND2', 18, 4, 0]],
      wires: [['VCC1.+', 'R1.1', [[-14, -12], [-8, -12]]], ['R1.1', 'R2.1', [[-8, -12], [-4, -12]]], ['R1.2', 'SET.1'], ['R2.2', 'RST.1'], ['SET.2', '@-8,6', 'v'], ['RST.2', '@-4,6', 'v'], ['@-8,6', '@-4,6'], ['@-6,6', 'GND1.GND'], ['R1.2', 'G1.A', [[-8, -7]]], ['R2.2', 'G2.B', [[-1, -4], [-1, 3]]], ['G1.Y', 'R3.1'], ['R3.2', 'LED1.A', [[18, -6]]], ['LED1.K', 'GND2.GND'], ['G1.Y', 'G2.A', [[9, -6], [9, -2], [2, -2], [2, 1]]], ['G2.Y', 'G1.B', [[10, 2], [10, -3], [3, -3], [3, -5]]]] } });

  les({ id: 'logic-dff', t: 'D flip-flop', s: 'Copies D to Q on each clock rise.',
    body: ['A D flip-flop is a latch with a gate on it: it only listens at the moment its clock input rises from 0 to 1. Then Q takes the value of D and holds it.',
      'Set D with the switch, then press the clock button. Change D without clocking: Q does not change.'],
    maths: ['Q(next) = D at the rising clock edge.'],
    tasks: [{ t: 'Set D = 1, then press the clock.', c: q => q.prop('S1', 'on') && q.lit('LED1'), do: q => { q.set('S1', 'on', true); q.set('SW1', 'pressed', true); q.wait(0.1); q.set('SW1', 'pressed', false); } },
      { t: 'Set D = 0 without clocking: Q stays 1. Then clock to clear it.', c: q => q.done(0) && !q.prop('S1', 'on') && !q.lit('LED1'), do: q => { q.set('S1', 'on', false); q.set('SW1', 'pressed', true); q.wait(0.1); q.set('SW1', 'pressed', false); } }],
    circuit: (() => { const d = SL.INFO.dff.demo(); d.parts.push(['resistor', 'RD', -4, 4, 1, { r: 10000 }]); return d; })() });

  les({ id: 'logic-counter', t: 'Binary counter', s: 'Each clock pulse adds one, in binary.',
    body: ['Chain flip-flops and you get a counter. Each clock pulse adds one to the number stored on its outputs, in binary: Q0 is worth 1, Q1 2, Q2 4 and Q3 8.',
      'The LEDs show the bits. After 15 (all on) it wraps round to 0.'],
    maths: ['0101 = 4 + 1 = 5.   1111 = 8 + 4 + 2 + 1 = 15.'],
    tasks: [{ t: 'Watch it count. Wait until it shows 5 (LEDs 0 and 2).', c: q => q.lit('L0') && !q.lit('L1') && q.lit('L2') && !q.lit('L3'), do: () => {}, wait: 6 },
      { t: 'Press reset to go back to 0.', c: q => q.prop('SW1', 'pressed') && !q.lit('L0') && !q.lit('L1') && !q.lit('L2') && !q.lit('L3'), do: set('SW1', 'pressed', true) }],
    circuit: { parts: [['clock', 'CLK1', -10, -4, 0, { f: 1 }], ['rail', 'VCC1', -12, 2, 0, { v: 5 }], ['button', 'SW1', -7, 4, 0], ['counter', 'U1', 0, -2, 0], ['led', 'L0', 8, -5, 1], ['led', 'L1', 10, -5, 1], ['led', 'L2', 12, -5, 1], ['led', 'L3', 14, -5, 1], ['resistor', 'R1', 11, 6, 0, { r: 330 }], ['ground', 'GND1', 16, 10, 0]],
      wires: [['CLK1.OUT', 'U1.CLK', [[-5, -4], [-5, -3]]], ['VCC1.+', 'SW1.1', [[-12, 4]]], ['SW1.2', 'U1.RST', [[-4, 4], [-4, -1]]], ['U1.Q0', 'L0.A', [[8, -5]]], ['U1.Q1', 'L1.A', [[5, -3], [5, -8], [10, -8]]], ['U1.Q2', 'L2.A', [[6, -1], [6, -9], [12, -9]]], ['U1.Q3', 'L3.A', [[7, 1], [7, -10], [14, -10]]], ['L0.K', '@8,3', 'v'], ['L1.K', '@10,3', 'v'], ['L2.K', '@12,3', 'v'], ['L3.K', '@14,3', 'v'], ['@8,3', '@14,3'], ['@9,3', 'R1.1', [[9, 6]]], ['R1.2', 'GND1.GND', [[16, 6]]]] } });

  les({ id: 'logic-display', t: '7-segment display', s: 'A decoder turns binary into digits.',
    body: ['A 7-segment display is seven LEDs named a to g arranged as an 8. To show “7” you light a, b and c.',
      'A decoder chip does the translation: give it a number in binary on A–D and it lights the right segments. Fed by a counter, it shows the count. (Each real segment would need its own resistor; this demo leaves them out to keep the drawing clear — the decoder’s outputs are current-limited.)'],
    maths: ['Segments for each digit are stored inside the decoder as a little table.'],
    tasks: [{ t: 'Watch the display count up. Wait until it shows 9.', c: q => q.rt('U2').q && (q.rt('U1').q || []).join('') === '1001', do: () => {}, wait: 10 }],
    circuit: { parts: [['clock', 'CLK1', -12, -4, 0, { f: 1 }], ['counter', 'U1', -4, -2, 0], ['decoder7', 'U2', 6, 0, 0], ['seg7', 'DIS1', 16, 0, 0], ['ground', 'GND1', 16, 8, 0]],
      wires: [['CLK1.OUT', 'U1.CLK', [[-9, -4], [-9, -3]]], ['U1.Q0', 'U2.A', [[0, -5], [2, -5], [2, -3]]], ['U1.Q1', 'U2.B', [[0, -3], [1, -3], [1, -1]]], ['U1.Q2', 'U2.C', [[0, -1], [0, 0], [3, 0], [3, 1]]], ['U1.Q3', 'U2.D', [[-1, 1], [-1, 3]]],
        ['U2.a', 'DIS1.a', [[17, -6]]], ['U2.b', 'DIS1.b', [[11, -4], [11, -7], [18, -7]]], ['U2.c', 'DIS1.c', [[12, -2], [12, 7], [17, 7]]], ['U2.d', 'DIS1.d', [[11, 0], [11, 6], [15, 6]]], ['U2.e', 'DIS1.e', [[10, 2], [10, 5], [14, 5]]], ['U2.f', 'DIS1.f', [[13, 4], [13, -5], [15, -5]]], ['U2.g', 'DIS1.g', [[14, 6], [14, 9], [12, 9], [12, -8], [14, -8]]], ['DIS1.−', 'GND1.GND', [['16', 4].map(Number)]]] } });

  les({ id: 'logic-adder', t: 'Adding in binary: half adder', s: 'XOR gives the sum, AND the carry.',
    body: ['Add two one-bit numbers: 0 + 0 = 0, 0 + 1 = 1, 1 + 1 = 10 in binary (0, carry 1).',
      'The sum bit is exactly XOR, and the carry is AND. Two gates make a <b>half adder</b> — the start of every computer’s arithmetic.'],
    maths: ['1 + 1 = 2 = binary 10: sum 0, carry 1.'],
    tasks: [{ t: 'Add 1 + 0: sum LED on, carry off.', c: q => q.lit('LS') && !q.lit('LC'), do: set('S1', 'on', true) },
      { t: 'Add 1 + 1: sum off, carry on.', c: q => !q.lit('LS') && q.lit('LC'), do: q => { q.set('S1', 'on', true); q.set('S2', 'on', true); } }],
    circuit: { parts: [['rail', 'VCC1', -16, -10, 0, { v: 5 }], ['switch', 'S1', -10, -6, 0], ['switch', 'S2', -10, 2, 0], ['xor', 'G1', 2, -5, 0], ['and', 'G2', 2, 3, 0], ['resistor', 'R1', 8, -5, 0, { r: 330 }], ['led', 'LS', 14, -5, 0], ['resistor', 'R2', 8, 3, 0, { r: 330 }], ['led', 'LC', 14, 3, 0, { color: 'yellow' }], ['ground', 'GND1', 18, 8, 0]],
      wires: [['VCC1.+', 'S1.1', [[-16, -6]]], ['S1.1', 'S2.1', [[-13, -6], [-13, 2]]], ['S1.2', 'G1.A', [[-5, -6]]], ['S2.2', 'G2.B', [[-5, 2], [-5, 4]]], ['S1.2', 'G2.A', [[-6, -6], [-6, 2], [-3, 2], [-3, 2]]], ['S2.2', 'G1.B', [[-4, 2], [-4, -4]]], ['G1.Y', 'R1.1'], ['R1.2', 'LS.A'], ['G2.Y', 'R2.1'], ['R2.2', 'LC.A'], ['LS.K', '@18,-5'], ['@18,-5', '@18,3'], ['LC.K', '@18,3'], ['@18,3', 'GND1.GND']] } });

  /* ============================== 12. POWER & PROJECTS ============================== */
  ch('projects', 'Power & projects', 'Regulators, power supplies, fuses and complete little gadgets.');

  les({ id: 'proj-reg', t: 'Voltage regulator', s: 'A steady 5 V from a changing battery.',
    body: ['Batteries sag as they run down, and logic chips want exactly 5 V. A <b>regulator</b> like the 7805 takes anything from about 7 V upwards and gives a steady 5 V.',
      'It burns the extra voltage as heat, so it needs at least 2 V more than it gives.'],
    maths: ['Heat = (Vin − 5) × I. 12 V, 100 mA: 0.7 W.'],
    tasks: [{ t: 'Change the pack to 8 cells (12 V): the output stays 5 V.', c: q => q.prop('B1', 'cells') === 8 && Math.abs(q.read('V1') - 5) < 0.1, do: set('B1', 'cells', 8) },
      { t: 'Drop to 4 cells (6 V): too little headroom, the output sags.', c: q => q.prop('B1', 'cells') === 4 && q.read('V1') < 4.8, do: set('B1', 'cells', 4) }],
    circuit: SL.INFO.regulator.demo() });

  les({ id: 'proj-psu', t: 'A complete power supply', s: 'AC → bridge → capacitor → regulator → steady DC.',
    body: ['This is what is inside a classic plug-in power supply: the AC (here 12 V peak) goes through a bridge rectifier, a big capacitor smooths the bumps, and a regulator gives a clean 5 V.',
      'The scope shows the bumpy DC before the regulator (yellow) and the flat output after it (blue).'],
    maths: ['Peak 12 V − 1.4 V (bridge) ≈ 10.6 V on the capacitor.'],
    tasks: [{ t: 'Check the output is a steady 5 V.', c: q => Math.abs(q.read('V1') - 5) < 0.15 && q.t > 0.5, do: () => {}, wait: 1 },
      { t: 'Shrink the smoothing capacitor to 10 µF: the output starts to dip.', c: q => q.prop('C1', 'c') <= 2e-5, do: set('C1', 'c', 10e-6) }],
    circuit: { parts: [['acsource', 'AC1', -16, 0, 3, { amp: 12, f: 50 }], ['bridge', 'BR1', -8, 0, 0], ['elcap', 'C1', -2, 2, 1, { c: 1000e-6 }], ['regulator', 'U1', 4, -4, 0], ['resistor', 'RL', 10, 0, 1, { r: 220 }], ['voltmeter', 'V1', 15, 2, 0], ['scope', 'SC1', 6, 13, 0, { tb: 0.05, vd: 5 }]],
      wires: [['AC1.2', 'BR1.~1', [[-16, -6], [-12, -6], [-12, 0]]], ['AC1.1', 'BR1.~2', [[-16, 6], [-4, 6], [-4, 0]]], ['BR1.+', '@-8,-4'], ['@-8,-4', 'U1.IN'], ['C1.+', '@-2,-4', 'v'], ['BR1.−', '@-8,8', 'v'], ['@-8,8', '@14,8'], ['C1.−', '@-2,8', 'v'], ['U1.GND', '@4,8', 'v'], ['U1.OUT', '@10,-4'], ['@10,-4', 'RL.1'], ['RL.2', '@10,8', 'v'], ['V1.+', '@16,-4', 'v'], ['@16,-4', '@10,-4'], ['V1.−', '@14,8', 'v'], ['SC1.CH1', '@4,10', [[4, 16], [3, 16], [3, 10]]], ['@4,10', '@-1,10'], ['@-1,10', '@-1,-4'], ['SC1.CH2', '@11,-4', [[6, 17], [11, 17]]], ['SC1.GND', '@8,8', 'v']] } });

  les({ id: 'proj-fuse', t: 'Fuses keep you safe', s: 'The weakest link, on purpose.',
    body: ['A fuse is a thin wire that melts when the current is too high, breaking the circuit before the real wires overheat.',
      'Press the button to short the lamp: the fuse blows and everything stops. A blown fuse means something is wrong — find the fault before replacing it. Press Repair to put in a new one.'],
    maths: ['Choose a fuse a bit above the normal current: here the lamp takes 0.11 A, the fuse is 0.5 A.'],
    tasks: [{ t: 'Press the button to cause a fault.', c: q => q.broken('F1'), do: set('SW1', 'pressed', true), wait: 0.3 },
      { t: 'Release, then press Repair.', c: q => q.done(0) && !q.broken('F1') && q.lit('LP1'), do: q => { q.set('SW1', 'pressed', false); q.repair(); } }],
    circuit: SL.INFO.fuse.demo() });

  les({ id: 'proj-traffic', t: 'Traffic light', s: 'A counter and gates run red, amber, green.',
    body: ['A clock drives a counter; gates decode its outputs into the three lights. Here: red while Q1 is 0, green while Q1 is 1, and amber whenever Q0 is 1 — a simple but recognisable sequence.',
      'Real traffic lights use microcontrollers, but the idea is the same: a counter steps through states and logic decides which lamps are on.'],
    maths: ['Red = NOT Q1. Green = Q1. Amber = Q0.'],
    tasks: [{ t: 'Watch a full cycle: see red, amber and green each light.', c: q => q.ever('LR') && q.ever('LA') && q.ever('LG'), do: () => {}, wait: 4 },
      { t: 'Slow the clock to 0.5 Hz.', c: q => q.prop('CLK1', 'f') <= 0.6, do: set('CLK1', 'f', 0.5) }],
    circuit: { parts: [['clock', 'CLK1', -12, -4, 0, { f: 2 }], ['counter', 'U1', -4, -2, 0], ['not', 'G1', 6, -8, 0], ['led', 'LR', 12, -8, 0, { color: 'red' }], ['led', 'LA', 12, -3, 0, { color: 'yellow' }], ['led', 'LG', 12, 2, 0, { color: 'green' }], ['resistor', 'R1', 20, 0, 1, { r: 220 }], ['ground', 'GND1', 20, 6, 0]],
      wires: [['CLK1.OUT', 'U1.CLK', [[-7, -4], [-7, -3]]], ['U1.Q0', 'LA.A', [[1, -5], [1, -3]]], ['U1.Q1', 'G1.A', [[2, -3], [2, -8]]], ['U1.Q1', 'LG.A', [[2, -3], [2, 2]]], ['G1.Y', 'LR.A'], ['LR.K', '@16,-8'], ['LA.K', '@16,-3'], ['LG.K', '@16,2'], ['@16,-8', '@16,2'], ['@16,-2', '@20,-2']] } });

  les({ id: 'proj-alarm', t: 'Latching alarm', s: 'Once triggered, it keeps ringing until reset.',
    body: ['A burglar alarm must keep sounding even after the door is closed again. A relay can hold itself on: one of its own contacts feeds its coil.',
      'The reed switch (door) briefly opens; the transistor energises the relay; its NO contact then keeps the coil powered. Only the reset button (NC) can break the loop.'],
    maths: [],
    tasks: [{ t: 'Open the door (tap the reed switch), then close it again: the buzzer keeps going.', c: q => q.prop('RS1', 'magnet') && q.rt('BZ1').on, do: q => { q.set('RS1', 'magnet', false); q.wait(0.3); q.set('RS1', 'magnet', true); } },
      { t: 'Press reset to silence it.', c: q => q.done(0) && !q.rt('BZ1').on, do: q => { q.set('SW1', 'pressed', true); q.wait(0.2); q.set('SW1', 'pressed', false); } }],
    circuit: { parts: [['battery9', 'B1', -16, 0, 3], ['resistor', 'R1', -8, -8, 1, { r: 10000 }], ['reed', 'RS1', -8, 2, 1, { magnet: true }], ['npn', 'Q1', 0, -2, 0], ['relay', 'K1', 6, -12, 0], ['buttonnc', 'SW1', 13, -18, 0], ['buzzer', 'BZ1', 14, -6, 1], ['diode', 'D1', 1, -12, 3]],
      wires: [['B1.+', '@-16,-22'], ['@-16,-22', '@10,-22'], ['R1.1', '@-8,-22', 'v'], ['R1.2', 'RS1.1', 'v'], ['RS1.1', 'Q1.B', [[-8, -2]]], ['RS1.2', '@-8,8', 'v'], ['@-8,8', 'B1.−', [[-16, 8]]], ['Q1.E', '@1,8', 'v'], ['@1,8', '@-8,8'], ['Q1.C', 'K1.coil−', [[1, -10], [3, -10]]], ['K1.coil+', '@3,-20', 'v'], ['@3,-20', '@11,-20'], ['@11,-20', '@11,-18'], ['SW1.2', '@15,-22', 'v'], ['@15,-22', '@10,-22'], ['K1.COM', '@9,-16', [[9, -12]]], ['@9,-16', '@11,-16'], ['@11,-16', '@11,-18'], ['K1.NO', '@9,-10', [[9, -14], [10, -14], [10, -10]]], ['@9,-10', '@3,-10'], ['D1.K', '@1,-14', 'v'], ['@1,-14', '@3,-14'], ['@3,-14', '@3,-20'], ['D1.A', '@1,-10', 'v'], ['BZ1.+', '@14,-22', 'v'], ['BZ1.−', '@14,8', 'v'], ['@14,8', '@1,8']] } });

  les({ id: 'proj-garden', t: 'Solar garden light', s: 'Charges by day, glows by night.',
    body: ['A garden light charges a battery (here a big capacitor) from a small solar panel by day. A diode stops the capacitor flowing back into the panel at night.',
      'A transistor watches the panel: while it makes voltage, the base is held low and the LED is off. In the dark, the base resistor turns the transistor on and the stored charge lights the LED.'],
    maths: ['Energy in a capacitor: E = ½ C V².'],
    tasks: [{ t: 'Let the sun charge it (light 100 %) for a few seconds.', c: q => q.prop('PV1', 'light') >= 90 && q.rt('C1').Vc > 2, do: set('PV1', 'light', 100), wait: 4 },
      { t: 'Night: turn the light to 0. The LED glows from the stored charge.', c: q => q.prop('PV1', 'light') < 5 && q.lit('LED1'), do: set('PV1', 'light', 0), wait: 0.2 }],
    circuit: { parts: [['solar', 'PV1', -14, 0, 3, { light: 20 }], ['schottky', 'D1', -8, -6, 0], ['elcap', 'C1', -2, 0, 1, { c: 0.5, vmax: 6.3 }], ['resistor', 'RB', 4, -4, 1, { r: 47000 }], ['npn', 'Q1', 8, 2, 0], ['resistor', 'R2', 2, 8, 0, { r: 10000 }], ['resistor', 'RC', 9, -4, 1, { r: 47 }], ['led', 'LED1', 13, -6, 0, { color: 'white' }]],
      wires: [['PV1.+', 'D1.A', [[-14, -6]]], ['D1.K', '@-2,-6'], ['@-2,-6', 'C1.+'], ['@-2,-6', '@4,-8'], ['RB.1', '@4,-8', 'v'], ['RB.2', 'Q1.B', [[4, 2]]], ['PV1.+', 'R2.1', [[-16, -6], [-16, 8]]], ['R2.2', '@5,8'], ['@5,8', '@5,2'], ['Q1.C', 'RC.2'], ['RC.1', 'LED1.K', [[9, -8], [11, -8], [11, -6]]], ['LED1.A', '@15,-8', [[15, -6]]], ['@15,-8', '@11,-9'], ['@11,-9', '@4,-9'], ['@4,-9', '@4,-8'], ['C1.−', '@-2,12', 'v'], ['PV1.−', '@-14,12', 'v'], ['@-14,12', '@9,12'], ['Q1.E', '@9,12', 'v']] } });

  SL.lessonDemo = id => { const l = SL.LESSONS.find(x => x.id === id); return l ? JSON.parse(JSON.stringify(l.circuit)) : { parts: [], wires: [] }; };
})();
