/* DIYLab — lessons part 2 (op-amps … projects), the home-page demo, the workshop starter,
 * example projects, example programs and the code reference. */
(function () {
  var DL = window.DL, L = DL.LESSONS;
  function T(en, de) { return { en: en, de: de }; }
  function les(o) { L.push(o); }
  function q(qq, answers, ok) { return { q: qq, a: answers, ok: ok }; }
  function seen(a, key, cond) { if (cond) a.memo[key] = 1; return !!a.memo[key]; }
  function near(x, y, tol) { return Math.abs(x - y) <= tol; }
  function code(lines) { return lines.join('\n') + '\n'; }
  function serial(a, id) { return (a.st(id).serial || ''); }
  function lastNum(a, id) { var m = serial(a, id).trim().split('\n').pop().match(/-?\d+(\.\d+)?/); return m ? +m[0] : NaN; }
  function blinks(a, id, key) { var l = a.lit(id); if (a.memo[key + 'l'] !== l) { a.memo[key + 'l'] = l; a.memo[key] = (a.memo[key] || 0) + 1; } return a.memo[key] || 0; }
  function hasCode(a, id, re) { return re.test(String(a.prop(id, 'code') || '').replace(/\s+/g, ' ')); }

  /* ====================== OP-AMPS ====================== */
  les({ id: 'o1', track: 'opamps', t: T('The comparator', 'Der Komparator'),
    b: { en: ['A **comparator** compares two voltages. If **+** is higher than **−**, the output goes HIGH; otherwise LOW. No in-between.', 'Here the LDR divider goes to +, a pot sets the switching point on −. A dark-activated light with a precise, adjustable threshold.'], de: ['Ein **Komparator** vergleicht zwei Spannungen. Ist **+** höher als **−**, geht der Ausgang auf HIGH, sonst auf LOW. Nichts dazwischen.', 'Hier geht der LDR-Teiler an +, ein Poti stellt an − die Schaltschwelle ein. Ein Dämmerungsschalter mit genauer, einstellbarer Schwelle.'] },
    c: { parts: [['B', 'psu', -16, 0, 0, { V: 9 }], ['R1', 'resistor', -8, -6, 1, { R: 10000 }], ['D', 'ldr', -8, 3, 1, { light: 70 }], ['P', 'pot', -2, -9, 0, { R: 10000, pos: 50 }], ['C', 'comparator', 4, -2, 0], ['R', 'resistor', 11, -5, 1, { R: 470 }], ['L', 'led', 11, 3, 1, { color: 'yellow' }]],
      wires: [['B.+', 'R1.1', 'red'], ['R1.2', 'D.1', 'yellow'], ['D.2', 'B.−', 'black'], ['R1.2', 'C.+', 'yellow'], ['B.+', 'P.B', 'red'], ['P.A', 'B.−', 'black'], ['P.W', 'C.−', 'blue'], ['B.+', 'C.V+', 'red'], ['C.V−', 'B.−', 'black'], ['C.OUT', 'R.1'], ['R.2', 'L.A'], ['L.K', 'B.−', 'black']] },
    tasks: [{ t: T('Dim the light slowly: at some point the LED snaps on.', 'Dimme das Licht langsam: Irgendwann springt die LED an.'), ok: function (a) { return a.lit('L'); } },
      { t: T('Move the threshold so the LED only switches on at **10 %** light.', 'Verschiebe die Schwelle so, dass die LED erst bei **10 %** Licht angeht.'), ok: function (a) { return +a.prop('D', 'light') <= 12 && a.lit('L') && +a.prop('P', 'pos') > 55; } }],
    m: { en: ['V+ > V− → OUT = HIGH', 'V+ < V− → OUT = LOW'], de: ['U+ > U− → OUT = HIGH', 'U+ < U− → OUT = LOW'] },
    q: q(T('+ is at 2 V, − is at 3 V. The output is…', '+ liegt bei 2 V, − bei 3 V. Der Ausgang ist…'), [T('HIGH', 'HIGH'), T('LOW', 'LOW'), T('2.5 V', '2,5 V')], 1) });

  les({ id: 'o2', track: 'opamps', t: T('Voltage follower', 'Spannungsfolger'),
    b: { en: ['Connect the output of an **op-amp** to its − input and it does something surprising: the output copies the + input exactly.', 'Why bother? The input takes almost no current, but the output can drive a load. It is a **buffer**.'], de: ['Verbinde den Ausgang eines **Operationsverstärkers** mit seinem −-Eingang, und er tut etwas Überraschendes: Der Ausgang kopiert genau den +-Eingang.', 'Wozu? Der Eingang braucht fast keinen Strom, der Ausgang aber kann eine Last treiben. Ein **Puffer**.'] },
    c: { parts: [['B', 'psu', -16, 0, 0, { V: 12 }], ['P', 'pot', -8, -6, 0, { R: 100000, pos: 50 }], ['O', 'opamp', 2, 0, 0], ['V1', 'voltmeter', -6, 6, 0], ['V2', 'voltmeter', 10, 6, 0], ['R', 'resistor', 10, -4, 1, { R: 1000 }]],
      wires: [['B.+', 'P.B', 'red'], ['P.A', 'B.−', 'black'], ['P.W', 'O.+', 'yellow'], ['O.OUT', 'O.−', 'blue'], ['B.+', 'O.V+', 'red'], ['O.V−', 'B.−', 'black'], ['V1.+', 'P.W', 'yellow'], ['V1.−', 'B.−', 'black'], ['V2.+', 'O.OUT', 'blue'], ['V2.−', 'B.−', 'black'], ['O.OUT', 'R.2', 'blue'], ['R.1', 'B.−', 'black']] },
    tasks: [{ t: T('Turn the pot: both meters always agree.', 'Dreh am Poti: Beide Messgeräte zeigen immer dasselbe.'), ok: function (a) { return seen(a, 'lo', a.val('V2') < 3) && seen(a, 'hi', a.val('V2') > 8) && near(a.val('V1'), a.val('V2'), 0.1); } }],
    m: { en: ['V_out = V_in', 'Gain = 1'], de: ['U_aus = U_ein', 'Verstärkung = 1'] },
    q: q(T('Why use a voltage follower?', 'Wozu dient ein Spannungsfolger?'), [T('To double the voltage', 'Um die Spannung zu verdoppeln'), T('To drive a load without loading the source', 'Um eine Last zu treiben, ohne die Quelle zu belasten'), T('To make AC', 'Um Wechselspannung zu erzeugen')], 1) });

  les({ id: 'o3', track: 'opamps', t: T('Non-inverting amplifier', 'Nichtinvertierender Verstärker'),
    b: { en: ['Feed back only **part** of the output with a divider, and the op-amp has to make the output bigger to keep both inputs equal.', 'The gain is set by two resistors: G = 1 + R2/R1.'], de: ['Führe nur einen **Teil** des Ausgangs über einen Teiler zurück, und der OPV muss den Ausgang größer machen, damit beide Eingänge gleich bleiben.', 'Die Verstärkung legen zwei Widerstände fest: V = 1 + R2/R1.'] },
    c: { parts: [['B', 'psu', -16, 0, 0, { V: 12 }], ['P', 'pot', -8, -6, 0, { R: 100000, pos: 10 }], ['O', 'opamp', 2, 0, 0], ['R2', 'resistor', 2, -7, 0, { R: 10000 }], ['R1', 'resistor', -3, 5, 1, { R: 10000 }], ['V1', 'voltmeter', -10, 6, 0], ['V2', 'voltmeter', 10, 6, 0]],
      wires: [['B.+', 'P.B', 'red'], ['P.A', 'B.−', 'black'], ['P.W', 'O.+', 'yellow'], ['O.OUT', 'R2.2', 'blue'], ['R2.1', 'O.−', 'blue'], ['O.−', 'R1.1', 'blue'], ['R1.2', 'B.−', 'black'], ['B.+', 'O.V+', 'red'], ['O.V−', 'B.−', 'black'], ['V1.+', 'P.W', 'yellow'], ['V1.−', 'B.−', 'black'], ['V2.+', 'O.OUT', 'blue'], ['V2.−', 'B.−', 'black']] },
    tasks: [{ t: T('Change R2 to **20k**: the gain becomes 3.', 'Ändere R2 auf **20k**: Die Verstärkung wird 3.'), ok: function (a) { return +a.prop('R2', 'R') === 20000 && +a.prop('R1', 'R') === 10000; } },
      { t: T('Turn the pot until the output is **9 V**.', 'Dreh das Poti, bis der Ausgang **9 V** zeigt.'), ok: function (a) { return near(a.val('V2'), 9, 0.25); } }],
    m: { en: ['G = 1 + R2 / R1', '1 + 20k / 10k = 3', '3 V × 3 = 9 V'], de: ['V = 1 + R2 / R1', '1 + 20k / 10k = 3', '3 V × 3 = 9 V'] },
    q: q(T('R1 = 1 kΩ, R2 = 9 kΩ. The gain is…', 'R1 = 1 kΩ, R2 = 9 kΩ. Die Verstärkung ist…'), [T('9', '9'), T('10', '10'), T('0.1', '0,1')], 1) });

  les({ id: 'o4', track: 'opamps', t: T('Inverting amplifier', 'Invertierender Verstärker'),
    b: { en: ['Feed the signal into the **−** input through R1 and the output comes out **upside down**: positive in, negative out.', 'This needs a split supply (+12 V and −12 V) so the output can go below zero.'], de: ['Gib das Signal über R1 an den **−**-Eingang, und der Ausgang kommt **umgekehrt** heraus: positiv rein, negativ raus.', 'Dafür braucht man eine geteilte Versorgung (+12 V und −12 V), damit der Ausgang unter null gehen kann.'] },
    c: { parts: [['VP', 'rail', 2, -8, 0, { V: 12 }], ['VN', 'rail', 2, 8, 2, { V: -12 }], ['G', 'ground', -6, 8, 0], ['IN', 'acsrc', -12, 2, 1, { V: 1, f: 1 }], ['R1', 'resistor', -6, -1, 0, { R: 10000 }], ['R2', 'resistor', 2, -5, 0, { R: 20000 }], ['O', 'opamp', 2, 0, 0], ['S', 'scope', 13, 0, 0, { tdiv: 0.2, vdiv: 2 }]],
      wires: [['IN.0', 'R1.1', 'yellow'], ['IN.1', 'G.GND', 'black'], ['R1.2', 'O.−', 'yellow'], ['O.+', 'G.GND', 'black'], ['O.−', 'R2.1', 'blue'], ['R2.2', 'O.OUT', 'blue'], ['VP.+', 'O.V+', 'red'], ['VN.+', 'O.V−', 'purple'], ['S.IN', 'O.OUT', 'blue'], ['S.GND', 'G.GND', 'black']] },
    tasks: [{ t: T('The output is −2 × the input. Change R2 to **50k** for a gain of −5.', 'Der Ausgang ist −2 × Eingang. Ändere R2 auf **50k** für die Verstärkung −5.'), ok: function (a) { return +a.prop('R2', 'R') === 50000; } },
      { t: T('Raise the input to 3 V peak: the output **clips** at the supply.', 'Erhöhe den Eingang auf 3 V Spitze: Der Ausgang wird an der Versorgung **begrenzt**.'), ok: function (a) { return +a.prop('IN', 'V') >= 3 && +a.prop('R2', 'R') >= 50000; } }],
    m: { en: ['G = −R2 / R1', '−20k / 10k = −2', '3 V × −5 = −15 V → clipped at ≈ −11 V'], de: ['V = −R2 / R1', '−20k / 10k = −2', '3 V × −5 = −15 V → begrenzt bei ≈ −11 V'] },
    q: q(T('Input +1 V, gain −3. Output?', 'Eingang +1 V, Verstärkung −3. Ausgang?'), [T('+3 V', '+3 V'), T('−3 V', '−3 V'), T('−0.33 V', '−0,33 V')], 1) });

  les({ id: 'o5', track: 'opamps', t: T('Thermostat', 'Thermostat'),
    b: { en: ['A comparator, a thermistor and a relay make a real **thermostat**: when the room is colder than the setpoint, the heater (lamp) switches on.', 'The pot is the temperature knob.'], de: ['Ein Komparator, ein Heißleiter und ein Relais ergeben ein echtes **Thermostat**: Ist es kälter als der Sollwert, schaltet die Heizung (Lampe) ein.', 'Das Poti ist der Temperaturregler.'] },
    c: { parts: [['B', 'psu', -18, 0, 0, { V: 12 }], ['N', 'ntc', -10, 4, 1, { T: 22 }], ['R1', 'resistor', -10, -5, 1, { R: 10000 }], ['P', 'pot', -4, -10, 0, { R: 10000, pos: 50 }], ['C', 'comparator', 2, -2, 0], ['RB', 'resistor', 8, 4, 0, { R: 4700 }], ['Q', 'npn', 13, 4, 0], ['K', 'relay', 18, -6, 0], ['D', 'diode', 11, -6, 1, { model: '1N4001' }], ['H', 'bulb', 26, 0, 1, { V: 12, P: 3 }, 'heater']],
      wires: [['B.+', 'R1.1', 'red'], ['R1.2', 'N.1', 'yellow'], ['N.2', 'B.−', 'black'], ['R1.2', 'C.+', 'yellow'], ['B.+', 'P.B', 'red'], ['P.A', 'B.−', 'black'], ['P.W', 'C.−', 'blue'], ['B.+', 'C.V+', 'red'], ['C.V−', 'B.−', 'black'], ['C.OUT', 'RB.1'], ['RB.2', 'Q.B'], ['Q.E', 'B.−', 'black'], ['B.+', 'K.C1', 'red'], ['K.C2', 'Q.C'], ['D.K', 'K.C1', 'red'], ['D.A', 'K.C2'], ['B.+', 'K.COM', 'orange'], ['K.NO', 'H.1', 'orange'], ['H.2', 'B.−', 'black']] },
    tasks: [{ t: T('Cool the room to **15 °C**: the heater turns on.', 'Kühle den Raum auf **15 °C**: Die Heizung geht an.'), ok: function (a) { var ok = +a.prop('N', 'T') <= 15 && a.lit('H'); if (ok) a.memo.h = 1; return ok; } },
      { t: T('Warm it to **30 °C**: the heater turns off.', 'Wärme ihn auf **30 °C**: Die Heizung geht aus.'), ok: function (a) { return a.memo.h && +a.prop('N', 'T') >= 30 && !a.lit('H'); } }],
    m: { en: ['Cold → R_NTC high → V+ high → OUT HIGH → relay on'], de: ['Kalt → R_NTC hoch → U+ hoch → OUT HIGH → Relais an'] },
    q: q(T('What sets the temperature at which the heater switches?', 'Was legt die Schalttemperatur fest?'), [T('The pot on the − input', 'Das Poti am −-Eingang'), T('The relay', 'Das Relais'), T('The lamp', 'Die Lampe')], 0) });

  /* ====================== 555 ====================== */
  var astable = function (o) {
    return { parts: [['B', 'battery', -14, 0, 1, { V: 9 }], ['U', 'timer555', 0, 0, 0], ['RA', 'resistor', -6, -8, 1, { R: o.ra || 1000 }], ['RB', 'resistor', 6, -8, 0, { R: o.rb || 47000 }], ['C', 'ecap', -4, 7, 3, { C: o.c || 0.00001 }], ['R', 'resistor', 7, 6, 0, { R: 470 }], ['L', 'led', 12, 6, 1, { color: o.col || 'red' }]].concat(o.extra || []),
      wires: [['B.+', 'U.VCC', 'red'], ['B.+', 'U.RST', 'red'], ['B.+', 'RA.1', 'red'], ['RA.2', 'U.DIS'], ['U.DIS', 'RB.1'], ['RB.2', 'U.THR'], ['U.THR', 'U.TRIG'], ['U.TRIG', 'C.+'], ['C.−', 'B.−', 'black'], ['U.GND', 'B.−', 'black'], ['U.OUT', 'R.1', 'yellow'], ['R.2', 'L.A'], ['L.K', 'B.−', 'black']].concat(o.ew || []) };
  };
  les({ id: 'n1', track: 'timer', t: T('555 blinker', '555-Blinker'),
    b: { en: ['The **555 timer** is one of the most famous chips ever. In **astable** mode it charges and discharges a capacitor between ⅓ and ⅔ of the supply, flipping its output each time.', 'The result: a steady blink. R_A, R_B and C set the speed.'], de: ['Der **555-Timer** ist einer der berühmtesten Chips überhaupt. Im **astabilen** Betrieb lädt und entlädt er einen Kondensator zwischen ⅓ und ⅔ der Versorgung und kippt dabei jedes Mal seinen Ausgang.', 'Ergebnis: ein gleichmäßiges Blinken. R_A, R_B und C bestimmen das Tempo.'] },
    c: astable({}),
    tasks: [{ t: T('Watch the LED blink.', 'Sieh der LED beim Blinken zu.'), ok: function (a) { return blinks(a, 'L', 'b') >= 4; } },
      { t: T('Make it blink faster: change C to **4.7µ**.', 'Lass sie schneller blinken: Ändere C auf **4.7µ**.'), ok: function (a) { return +a.prop('C', 'C') <= 0.0000047; } }],
    m: { en: ['f = 1.44 / ((R_A + 2 R_B) × C)', '1.44 / (95 kΩ × 10 µF) ≈ 1.5 Hz'], de: ['f = 1,44 / ((R_A + 2 R_B) × C)', '1,44 / (95 kΩ × 10 µF) ≈ 1,5 Hz'] },
    q: q(T('How do you make a 555 blink slower?', 'Wie blinkt ein 555 langsamer?'), [T('Bigger C', 'Größeres C'), T('Smaller C', 'Kleineres C'), T('Higher supply voltage', 'Höhere Versorgungsspannung')], 0) });

  les({ id: 'n2', track: 'timer', t: T('Frequency and duty cycle', 'Frequenz und Tastgrad'),
    b: { en: ['Look at the output on the scope. The **high** time depends on R_A + R_B, the **low** time only on R_B.', 'The ratio of high time to period is the **duty cycle**.'], de: ['Sieh dir den Ausgang auf dem Oszilloskop an. Die **High**-Zeit hängt von R_A + R_B ab, die **Low**-Zeit nur von R_B.', 'Das Verhältnis High-Zeit zu Periode ist der **Tastgrad**.'] },
    c: astable({ rb: 22000, extra: [['O', 'scope', 22, -2, 0, { tdiv: 0.1, vdiv: 2 }]], ew: [['O.IN', 'U.OUT', 'yellow'], ['O.GND', 'B.−', 'black']] }),
    tasks: [{ t: T('Make R_A as big as R_B (**22k**): the high time gets much longer than the low time.', 'Mach R_A so groß wie R_B (**22k**): Die High-Zeit wird viel länger als die Low-Zeit.'), ok: function (a) { return +a.prop('RA', 'R') >= 22000; } }],
    m: { en: ['t_high = 0.693 × (R_A + R_B) × C', 't_low = 0.693 × R_B × C', 'duty = t_high / (t_high + t_low)'], de: ['t_high = 0,693 × (R_A + R_B) × C', 't_low = 0,693 × R_B × C', 'Tastgrad = t_high / (t_high + t_low)'] },
    q: q(T('Can a basic 555 astable have a duty cycle below 50 %?', 'Kann ein einfacher 555-Astabil unter 50 % Tastgrad?'), [T('Yes, easily', 'Ja, leicht'), T('No — t_high is always longer', 'Nein – t_high ist immer länger'), T('Only at 12 V', 'Nur bei 12 V')], 1) });

  les({ id: 'n3', track: 'timer', t: T('Monostable: one pulse', 'Monoflop: ein Impuls'),
    b: { en: ['In **monostable** mode the 555 waits. A short press on TRIG starts one pulse whose length is set by R and C — like a staircase light that stays on for a while.'], de: ['Im **monostabilen** Betrieb wartet der 555. Ein kurzer Druck auf TRIG startet einen Impuls, dessen Länge R und C bestimmen – wie ein Treppenlicht, das eine Weile anbleibt.'] },
    c: { parts: [['B', 'battery', -14, 0, 1, { V: 9 }], ['U', 'timer555', 0, 0, 0], ['R', 'resistor', -6, -8, 1, { R: 100000 }], ['C', 'ecap', 6, -9, 3, { C: 0.00002 }], ['RT', 'resistor', -6, 8, 1, { R: 10000 }], ['K', 'button', -1, 8, 1], ['RL', 'resistor', 7, 6, 0, { R: 470 }], ['L', 'led', 12, 6, 1, { color: 'green' }]],
      wires: [['B.+', 'U.VCC', 'red'], ['B.+', 'U.RST', 'red'], ['B.+', 'R.1', 'red'], ['R.2', 'U.DIS'], ['U.DIS', 'U.THR'], ['U.THR', 'C.+'], ['C.−', 'B.−', 'black'], ['U.GND', 'B.−', 'black'], ['B.+', 'RT.1', 'red'], ['RT.2', 'U.TRIG'], ['U.TRIG', 'K.1'], ['K.2', 'B.−', 'black'], ['U.OUT', 'RL.1', 'yellow'], ['RL.2', 'L.A'], ['L.K', 'B.−', 'black']] },
    tasks: [{ t: T('Tap the button once: the LED stays on for about 2 s.', 'Tippe einmal auf den Taster: Die LED bleibt etwa 2 s an.'), ok: function (a) { return !a.st('K').pressed && a.lit('L'); } }],
    m: { en: ['t = 1.1 × R × C', '1.1 × 100 kΩ × 20 µF = 2.2 s'], de: ['t = 1,1 × R × C', '1,1 × 100 kΩ × 20 µF = 2,2 s'] },
    q: q(T('R = 47 kΩ, C = 100 µF. Pulse length?', 'R = 47 kΩ, C = 100 µF. Impulslänge?'), [T('≈ 0.5 s', '≈ 0,5 s'), T('≈ 5 s', '≈ 5 s'), T('≈ 50 s', '≈ 50 s')], 1) });

  les({ id: 'n4', track: 'timer', t: T('Alarm beeper', 'Alarm-Piepser'),
    b: { en: ['Swap the LED for a **buzzer** and the 555 becomes a beeping alarm. A switch on the RESET pin turns the whole thing on and off: when RST is LOW, the 555 is silent.'], de: ['Tausche die LED gegen einen **Summer**, und der 555 wird zum piepsenden Alarm. Ein Schalter am RESET-Pin schaltet alles ein und aus: Ist RST auf LOW, schweigt der 555.'] },
    c: { parts: [['B', 'battery', -14, 0, 1, { V: 9 }], ['U', 'timer555', 0, 0, 0], ['RA', 'resistor', -6, -8, 1, { R: 1000 }], ['RB', 'resistor', 6, -8, 0, { R: 33000 }], ['C', 'ecap', -4, 7, 3, { C: 0.00001 }], ['Z', 'buzzer', 9, 6, 0], ['S', 'switch', 9, -2, 0, {}, 'arm'], ['RR', 'resistor', 13, 2, 1, { R: 10000 }]],
      wires: [['B.+', 'U.VCC', 'red'], ['B.+', 'RA.1', 'red'], ['RA.2', 'U.DIS'], ['U.DIS', 'RB.1'], ['RB.2', 'U.THR'], ['U.THR', 'U.TRIG'], ['U.TRIG', 'C.+'], ['C.−', 'B.−', 'black'], ['U.GND', 'B.−', 'black'], ['U.OUT', 'Z.+', 'yellow'], ['Z.−', 'B.−', 'black'], ['B.+', 'S.1', 'red'], ['S.2', 'U.RST'], ['U.RST', 'RR.1'], ['RR.2', 'B.−', 'black']] },
    tasks: [{ t: T('Arm the alarm with the switch: it beeps.', 'Schalte den Alarm mit dem Schalter scharf: Er piept.'), ok: function (a) { return a.prop('S', 'on') && seen(a, 'z', a.st('Z').on); } }],
    m: { en: ['RST < 0.7 V → output forced LOW'], de: ['RST < 0,7 V → Ausgang zwangsweise LOW'] },
    q: q(T('What does the 555 RESET pin do when it is LOW?', 'Was macht der RESET-Pin des 555 bei LOW?'), [T('Stops the timer, output LOW', 'Stoppt den Timer, Ausgang LOW'), T('Doubles the frequency', 'Verdoppelt die Frequenz'), T('Nothing', 'Nichts')], 0) });

  /* ====================== LOGIC ====================== */
  function gateC(type, two) {
    var parts = [['V', 'rail', -12, -8, 0, { V: 5 }], ['SA', 'switch', -6, -4, 0, {}, 'A'], ['G', type, 3, 0, 0], ['R', 'resistor', 9, 0, 0, { R: 330 }], ['L', 'led', 13, 3, 1, { color: 'green' }, 'Y'], ['GND', 'ground', 13, 8, 0]];
    var wires = [['V.+', 'SA.1', 'red'], ['G.Y', 'R.1', 'yellow'], ['R.2', 'L.A'], ['L.K', 'GND.GND', 'black']];
    if (two) { parts.push(['SB', 'switch', -6, 4, 0, {}, 'B']); wires.push(['V.+', 'SB.1', 'red'], ['SA.2', 'G.A', 'blue'], ['SB.2', 'G.B', 'blue']); }
    else wires.push(['SA.2', 'G.A', 'blue']);
    return { parts: parts, wires: wires };
  }
  les({ id: 'g1', track: 'logic', t: T('The AND gate', 'Das UND-Gatter'),
    b: { en: ['Digital circuits only know two states: **1** (HIGH, here 5 V) and **0** (LOW, 0 V).', 'An **AND gate** outputs 1 only if **all** inputs are 1. Its behaviour is written as a **truth table**.'], de: ['Digitale Schaltungen kennen nur zwei Zustände: **1** (HIGH, hier 5 V) und **0** (LOW, 0 V).', 'Ein **UND-Gatter** gibt nur dann 1 aus, wenn **alle** Eingänge 1 sind. Sein Verhalten steht in einer **Wahrheitstabelle**.'] },
    c: gateC('and', true),
    tasks: [{ t: T('Find the only input combination that lights Y.', 'Finde die einzige Eingangskombination, bei der Y leuchtet.'), ok: function (a) { return a.lit('L'); } }],
    m: { en: ['A B | Y', '0 0 | 0', '0 1 | 0', '1 0 | 0', '1 1 | 1'], de: ['A B | Y', '0 0 | 0', '0 1 | 0', '1 0 | 0', '1 1 | 1'] },
    q: q(T('AND with inputs 1 and 0 gives…', 'UND mit den Eingängen 1 und 0 ergibt…'), [T('0', '0'), T('1', '1')], 0) });

  les({ id: 'g2', track: 'logic', t: T('OR and NOT', 'ODER und NICHT'),
    b: { en: ['An **OR gate** outputs 1 if **at least one** input is 1.', 'A **NOT gate** (inverter) flips its input: 1 becomes 0, 0 becomes 1. Here the NOT follows the OR, which makes a **NOR**.'], de: ['Ein **ODER-Gatter** gibt 1 aus, wenn **mindestens ein** Eingang 1 ist.', 'Ein **NICHT-Gatter** (Inverter) dreht seinen Eingang um: aus 1 wird 0, aus 0 wird 1. Hier folgt das NICHT dem ODER – das ergibt ein **NOR**.'] },
    c: { parts: [['V', 'rail', -12, -8, 0, { V: 5 }], ['SA', 'switch', -6, -4, 0, {}, 'A'], ['SB', 'switch', -6, 4, 0, {}, 'B'], ['G', 'or', 2, 0, 0], ['N', 'not', 9, 0, 0], ['R1', 'resistor', 4, 6, 1, { R: 330 }], ['L1', 'led', 4, 11, 1, { color: 'yellow' }, 'OR'], ['R2', 'resistor', 14, 4, 1, { R: 330 }], ['L2', 'led', 14, 9, 1, { color: 'red' }, 'NOR'], ['GND', 'ground', 9, 15, 0]],
      wires: [['V.+', 'SA.1', 'red'], ['V.+', 'SB.1', 'red'], ['SA.2', 'G.A', 'blue'], ['SB.2', 'G.B', 'blue'], ['G.Y', 'N.A', 'yellow'], ['G.Y', 'R1.1', 'yellow'], ['R1.2', 'L1.A'], ['L1.K', 'GND.GND', 'black'], ['N.Y', 'R2.1', 'yellow'], ['R2.2', 'L2.A'], ['L2.K', 'GND.GND', 'black']] },
    tasks: [{ t: T('Light **OR** with just one switch.', 'Bring **ODER** mit nur einem Schalter zum Leuchten.'), ok: function (a) { return a.lit('L1') && a.prop('SA', 'on') !== a.prop('SB', 'on'); } },
      { t: T('Make **NOR** light up.', 'Bring **NOR** zum Leuchten.'), ok: function (a) { return a.memo.x && a.lit('L2'); } }],
    m: { en: ['OR: Y = A + B', 'NOT: Y = Ā', 'NOR = NOT(A + B)'], de: ['ODER: Y = A + B', 'NICHT: Y = Ā', 'NOR = NICHT(A + B)'] },
    q: q(T('NOT 1 = ?', 'NICHT 1 = ?'), [T('0', '0'), T('1', '1')], 0) });
  L[L.length - 1].tasks[0].ok = function (a) { var ok = a.lit('L1') && a.prop('SA', 'on') !== a.prop('SB', 'on'); if (ok) a.memo.x = 1; return ok; };

  les({ id: 'g3', track: 'logic', t: T('XOR: one or the other', 'XOR: entweder – oder'),
    b: { en: ['**XOR** (exclusive OR) outputs 1 when the inputs are **different**. It is the staircase light from the switches track, and the heart of adding binary numbers.'], de: ['**XOR** (exklusives ODER) gibt 1 aus, wenn die Eingänge **verschieden** sind. Das ist das Treppenlicht aus dem Schalter-Kapitel und das Herz der binären Addition.'] },
    c: gateC('xor', true),
    tasks: [{ t: T('Light Y, then flip the **other** switch too: it goes out.', 'Bring Y zum Leuchten, dann leg auch den **anderen** Schalter um: Es geht aus.'), ok: function (a) { seen(a, 'y', a.lit('L')); return a.memo.y && a.prop('SA', 'on') && a.prop('SB', 'on') && !a.lit('L'); } }],
    m: { en: ['A B | Y', '0 0 | 0', '0 1 | 1', '1 0 | 1', '1 1 | 0'], de: ['A B | Y', '0 0 | 0', '0 1 | 1', '1 0 | 1', '1 1 | 0'] },
    q: q(T('XOR with 1 and 1 gives…', 'XOR mit 1 und 1 ergibt…'), [T('0', '0'), T('1', '1')], 0) });

  les({ id: 'g4', track: 'logic', t: T('NAND — the universal gate', 'NAND – das Universalgatter'),
    b: { en: ['**NAND** is AND followed by NOT. Surprisingly, you can build **every** other gate from NANDs alone.', 'Connect both inputs of a NAND together and it becomes a NOT gate. Try it: add a NAND, wire its A and B together.'], de: ['**NAND** ist UND gefolgt von NICHT. Erstaunlich: Aus NANDs allein lässt sich **jedes** andere Gatter bauen.', 'Verbinde beide Eingänge eines NAND, und es wird zum NICHT-Gatter. Probier es: Füge ein NAND hinzu und verbinde A und B.'] },
    c: gateC('nand', true),
    tasks: [{ t: T('Find when the NAND output is **0**.', 'Finde heraus, wann der NAND-Ausgang **0** ist.'), ok: function (a) { return a.on && a.prop('SA', 'on') && a.prop('SB', 'on') && !a.lit('L'); } }],
    m: { en: ['NAND: Y = NOT(A · B)', 'NOT A = A NAND A'], de: ['NAND: Y = NICHT(A · B)', 'NICHT A = A NAND A'] },
    q: q(T('A NAND gate is 0 only when…', 'Ein NAND ist nur 0, wenn…'), [T('both inputs are 1', 'beide Eingänge 1 sind'), T('both inputs are 0', 'beide Eingänge 0 sind'), T('the inputs differ', 'die Eingänge verschieden sind')], 0) });

  les({ id: 'g5', track: 'logic', t: T('Half adder', 'Halbaddierer'),
    b: { en: ['Computers add in binary. Adding two single bits gives a **sum** and a **carry**: 1 + 1 = 10 in binary (sum 0, carry 1).', 'XOR makes the sum, AND makes the carry. That is a **half adder** — billions of these are inside your phone.'], de: ['Computer rechnen binär. Zwei einzelne Bits ergeben eine **Summe** und einen **Übertrag**: 1 + 1 = 10 binär (Summe 0, Übertrag 1).', 'XOR bildet die Summe, UND den Übertrag. Das ist ein **Halbaddierer** – Milliarden davon stecken in deinem Handy.'] },
    c: { parts: [['V', 'rail', -12, -8, 0, { V: 5 }], ['SA', 'switch', -6, -4, 0, {}, 'A'], ['SB', 'switch', -6, 4, 0, {}, 'B'], ['X', 'xor', 3, -4, 0], ['A', 'and', 3, 5, 0], ['R1', 'resistor', 9, -4, 0, { R: 330 }], ['R2', 'resistor', 9, 5, 0, { R: 330 }], ['L1', 'led', 13, -1, 1, { color: 'green' }, 'sum'], ['L2', 'led', 13, 8, 1, { color: 'red' }, 'carry'], ['GND', 'ground', 17, 12, 0]],
      wires: [['V.+', 'SA.1', 'red'], ['V.+', 'SB.1', 'red'], ['SA.2', 'X.A', 'blue'], ['SB.2', 'X.B', 'blue'], ['SA.2', 'A.A', 'blue'], ['SB.2', 'A.B', 'blue'], ['X.Y', 'R1.1', 'yellow'], ['A.Y', 'R2.1', 'yellow'], ['R1.2', 'L1.A'], ['R2.2', 'L2.A'], ['L1.K', 'GND.GND', 'black'], ['L2.K', 'GND.GND', 'black']] },
    tasks: [{ t: T('Compute 1 + 0: only **sum** lights.', 'Rechne 1 + 0: Nur **sum** leuchtet.'), ok: function (a) { return a.lit('L1') && !a.lit('L2'); } },
      { t: T('Compute 1 + 1: only **carry** lights (binary 10 = 2).', 'Rechne 1 + 1: Nur **carry** leuchtet (binär 10 = 2).'), ok: function (a) { return !a.lit('L1') && a.lit('L2'); } }],
    m: { en: ['sum = A XOR B', 'carry = A AND B', '1 + 1 = 10₂ = 2'], de: ['Summe = A XOR B', 'Übertrag = A UND B', '1 + 1 = 10₂ = 2'] },
    q: q(T('What is 1 + 1 in binary?', 'Was ist 1 + 1 binär?'), [T('2', '2'), T('10', '10'), T('11', '11')], 1) });

  les({ id: 'g6', track: 'logic', t: T('Memory: the D flip-flop', 'Speicher: das D-Flipflop'),
    b: { en: ['A **flip-flop** remembers one bit. On each rising edge of **CLK** it copies D to Q — and keeps it, whatever D does afterwards.', 'This is how computers store data: billions of tiny memories like this one.'], de: ['Ein **Flipflop** merkt sich ein Bit. Bei jeder steigenden Flanke an **CLK** kopiert es D nach Q – und behält es, egal was D danach tut.', 'So speichern Computer Daten: Milliarden kleiner Speicher wie dieser.'] },
    c: { parts: [['V', 'rail', -12, -8, 0, { V: 5 }], ['SD', 'switch', -6, -3, 0, {}, 'D'], ['K', 'button', -6, 3, 0, {}, 'CLK'], ['F', 'dff', 3, 0, 0], ['R', 'resistor', 9, -1, 0, { R: 330 }], ['L', 'led', 13, 2, 1, { color: 'blue' }, 'Q'], ['GND', 'ground', 13, 7, 0]],
      wires: [['V.+', 'SD.1', 'red'], ['V.+', 'K.1', 'red'], ['SD.2', 'F.D', 'blue'], ['K.2', 'F.CLK', 'purple'], ['F.Q', 'R.1', 'yellow'], ['R.2', 'L.A'], ['L.K', 'GND.GND', 'black']] },
    tasks: [{ t: T('Set D = 1 and press CLK: Q becomes 1.', 'Setze D = 1 und drücke CLK: Q wird 1.'), ok: function (a) { var ok = a.lit('L'); if (ok) a.memo.q = 1; return ok; } },
      { t: T('Set D = 0 **without** pressing CLK: Q remembers 1.', 'Setze D = 0, **ohne** CLK zu drücken: Q merkt sich die 1.'), ok: function (a) { return a.memo.q && !a.prop('SD', 'on') && a.lit('L'); } }],
    m: { en: ['Q(next) = D at the rising clock edge', 'Otherwise Q holds its value'], de: ['Q(neu) = D bei steigender Taktflanke', 'Sonst behält Q seinen Wert'] },
    q: q(T('When does a D flip-flop copy D to Q?', 'Wann kopiert ein D-Flipflop D nach Q?'), [T('Whenever D changes', 'Immer wenn sich D ändert'), T('On the rising clock edge', 'Bei der steigenden Taktflanke'), T('Never', 'Nie')], 1) });

  les({ id: 'g7', track: 'logic', t: T('Counting: counter, decoder, display', 'Zählen: Zähler, Decoder, Anzeige'),
    b: { en: ['A **counter** adds one on every clock pulse and outputs the number in binary on Q0…Q3. A **decoder** turns that into the segments of a **7-segment display**.', 'The square-wave generator is the clock. Watch it count from 0 to F (15) in hexadecimal.'], de: ['Ein **Zähler** zählt bei jedem Takt um eins hoch und gibt die Zahl binär an Q0…Q3 aus. Ein **Decoder** macht daraus die Segmente einer **7-Segment-Anzeige**.', 'Der Rechteckgenerator ist der Takt. Sieh zu, wie er hexadezimal von 0 bis F (15) zählt.'] },
    c: { parts: [['G', 'siggen', -16, 2, 1, { V: 5, f: 2 }], ['GND', 'ground', -16, 8, 0], ['C', 'counter', -7, 0, 0], ['D', 'decoder', 4, 0, 0], ['S', 'sevenseg', 14, 0, 0], ['GND2', 'ground', 20, 8, 0], ['K', 'button', -13, -7, 0, {}, 'reset'], ['V', 'rail', -18, -8, 0, { V: 5 }]],
      wires: [['G.+', 'C.CLK', 'purple'], ['G.−', 'GND.GND', 'black'], ['C.Q0', 'D.A'], ['C.Q1', 'D.B'], ['C.Q2', 'D.C'], ['C.Q3', 'D.D'], ['D.a', 'S.a'], ['D.b', 'S.b'], ['D.c', 'S.c'], ['D.d', 'S.d'], ['D.e', 'S.e'], ['D.f', 'S.f'], ['D.g', 'S.g'], ['S.7', 'GND2.GND', 'black'], ['V.+', 'K.1', 'red'], ['K.2', 'C.RST', 'blue']] },
    tasks: [{ t: T('Wait until the display shows **9**.', 'Warte, bis die Anzeige **9** zeigt.'), ok: function (a) { return a.st('C').n === 9; } },
      { t: T('Press **reset** to go back to 0.', 'Drücke **reset**, um auf 0 zurückzusetzen.'), ok: function (a) { return !!a.st('K').pressed && a.st('C').n === 0; } }],
    m: { en: ['Q3 Q2 Q1 Q0 = 1001₂ = 9', '4 bits → 0 … 15'], de: ['Q3 Q2 Q1 Q0 = 1001₂ = 9', '4 Bit → 0 … 15'] },
    q: q(T('How many different numbers can 4 bits hold?', 'Wie viele verschiedene Zahlen passen in 4 Bit?'), [T('4', '4'), T('8', '8'), T('16', '16')], 2) });

  /* ====================== MICROCONTROLLER ====================== */
  function mcuLeds(pins, extraParts, extraWires, codeStr) {
    var parts = [['M', 'mcu', 0, 0, 0, { code: codeStr }]], wires = [], cols = ['red', 'yellow', 'green', 'blue', 'white'];
    pins.forEach(function (p, i) {
      var x = { 13: -6, 12: -5, 11: -4, 10: -3, 9: -2, 8: -1, 7: 0, 6: 1, 5: 2, 4: 3, 3: 4, 2: 5 }[p[0]] * 1, gx = -12 + i * 5;
      parts.push(['R' + i, 'resistor', gx, -10, 3, { R: 220 }], ['L' + i, 'led', gx, -15, 3, { color: p[1] || cols[i] }, p[2] || '']);
      wires.push(['M.D' + p[0], 'R' + i + '.1', p[1] === 'yellow' ? 'orange' : (p[1] || 'yellow')], ['R' + i + '.2', 'L' + i + '.A'], ['L' + i + '.K', 'M.0', 'black']);
      void x;
    });
    return { parts: parts.concat(extraParts || []), wires: wires.concat(extraWires || []) };
  }
  DL.CODE = {};
  DL.CODE.blink = code(['// Blink: an LED on pin 13', 'void setup() {', '  pinMode(13, OUTPUT);', '}', '', 'void loop() {', '  digitalWrite(13, HIGH);  // LED on', '  delay(500);              // wait 500 ms', '  digitalWrite(13, LOW);   // LED off', '  delay(500);', '}']);
  DL.CODE.traffic = code(['// Traffic light: red 12, yellow 11, green 10', 'int RED = 12;', 'int YELLOW = 11;', 'int GREEN = 10;', '', 'void setup() {', '  pinMode(RED, OUTPUT);', '  pinMode(YELLOW, OUTPUT);', '  pinMode(GREEN, OUTPUT);', '}', '', 'void light(int r, int y, int g, int ms) {', '  digitalWrite(RED, r);', '  digitalWrite(YELLOW, y);', '  digitalWrite(GREEN, g);', '  delay(ms);', '}', '', 'void loop() {', '  light(HIGH, LOW, LOW, 3000);   // red', '  light(HIGH, HIGH, LOW, 1000);  // red + yellow', '  light(LOW, LOW, HIGH, 3000);   // green', '  light(LOW, HIGH, LOW, 1000);   // yellow', '}']);
  DL.CODE.button = code(['// Button on pin 2 (to GND), LED on pin 13', 'void setup() {', '  pinMode(2, INPUT_PULLUP);  // internal pull-up: released = HIGH', '  pinMode(13, OUTPUT);', '}', '', 'void loop() {', '  if (digitalRead(2) == LOW) {   // pressed', '    digitalWrite(13, HIGH);', '  } else {', '    digitalWrite(13, LOW);', '  }', '}']);
  DL.CODE.pot = code(['// Read a potentiometer on A0 and print it', 'void setup() {', '  Serial.begin(9600);', '}', '', 'void loop() {', '  int value = analogRead(A0);          // 0 … 1023', '  float volts = value * 5.0 / 1023.0;', '  Serial.print(value);', '  Serial.print("  ");', '  Serial.print(volts, 2);', '  Serial.println(" V");', '  delay(200);', '}']);
  DL.CODE.fade = code(['// Fade an LED on PWM pin 9', 'int level = 0;', 'int step = 5;', '', 'void setup() {', '  pinMode(9, OUTPUT);', '}', '', 'void loop() {', '  analogWrite(9, level);   // 0 = off … 255 = full', '  level = level + step;', '  if (level <= 0 || level >= 255) {', '    step = -step;          // turn around', '  }', '  delay(20);', '}']);
  DL.CODE.night = code(['// Night light: LDR divider on A0, LED on pin 13', 'int threshold = 600;', '', 'void setup() {', '  pinMode(13, OUTPUT);', '  Serial.begin(9600);', '}', '', 'void loop() {', '  int dark = analogRead(A0);   // higher = darker', '  Serial.println(dark);', '  if (dark > threshold) {', '    digitalWrite(13, HIGH);', '  } else {', '    digitalWrite(13, LOW);', '  }', '  delay(100);', '}']);
  DL.CODE.servo = code(['// Servo follows the potentiometer', 'void setup() {', '  Serial.begin(9600);', '}', '', 'void loop() {', '  int value = analogRead(A0);', '  int angle = map(value, 0, 1023, 0, 180);', '  servoWrite(9, angle);   // DIYLab helper: angle 0 … 180', '  Serial.println(angle);', '  delay(50);', '}']);
  DL.CODE.melody = code(['// Play a little tune on a buzzer (pin 8)', 'int notes[] = {262, 294, 330, 349, 392, 440, 494, 523};', '', 'void setup() {', '}', '', 'void loop() {', '  for (int i = 0; i < 8; i++) {', '    tone(8, notes[i]);', '    delay(250);', '  }', '  noTone(8);', '  delay(1000);', '}']);
  DL.CODE.counter = code(['// Count 0 … 9 on a 7-segment display through a decoder', '// decoder inputs A, B, C, D on pins 2, 3, 4, 5', 'int n = 0;', '', 'void setup() {', '  for (int p = 2; p <= 5; p++) pinMode(p, OUTPUT);', '}', '', 'void show(int v) {', '  for (int b = 0; b < 4; b++) {', '    digitalWrite(2 + b, bitRead(v, b));', '  }', '}', '', 'void loop() {', '  show(n);', '  n = (n + 1) % 10;', '  delay(700);', '}']);
  DL.CODE.temp = code(['// Temperature logger: sensor (10 mV/°C) on A0', 'void setup() {', '  Serial.begin(9600);', '}', '', 'void loop() {', '  int raw = analogRead(A0);', '  float volts = raw * 5.0 / 1023.0;', '  float celsius = volts * 100.0;', '  Serial.print("Temperature: ");', '  Serial.print(celsius, 1);', '  Serial.println(" C");', '  delay(500);', '}']);
  DL.CODE.motor = code(['// Motor speed from a potentiometer (PWM on pin 9 → MOSFET)', 'void setup() {', '  pinMode(9, OUTPUT);', '}', '', 'void loop() {', '  int value = analogRead(A0);', '  analogWrite(9, value / 4);   // 0 … 1023 → 0 … 255', '  delay(20);', '}']);
  DL.CODE.alarm = code(['// Alarm: PIR on pin 2 sets the alarm, button on pin 3 resets it', 'bool alarm = false;', '', 'void setup() {', '  pinMode(2, INPUT);', '  pinMode(3, INPUT_PULLUP);', '  pinMode(13, OUTPUT);', '  pinMode(8, OUTPUT);', '  Serial.begin(9600);', '}', '', 'void loop() {', '  if (digitalRead(2) == HIGH && !alarm) {', '    alarm = true;', '    Serial.println("ALARM!");', '  }', '  if (digitalRead(3) == LOW) {', '    alarm = false;', '    noTone(8);', '  }', '  if (alarm) {', '    digitalWrite(13, HIGH);', '    tone(8, 880);', '    delay(200);', '    digitalWrite(13, LOW);', '    noTone(8);', '    delay(200);', '  }', '}']);
  DL.CODE.fan = code(['// Automatic fan: on above 30 °C', 'float limit = 30.0;', '', 'void setup() {', '  pinMode(9, OUTPUT);', '  Serial.begin(9600);', '}', '', 'void loop() {', '  float celsius = analogRead(A0) * 500.0 / 1023.0;', '  Serial.println(celsius, 1);', '  if (celsius > limit) {', '    digitalWrite(9, HIGH);', '  } else {', '    digitalWrite(9, LOW);', '  }', '  delay(250);', '}']);

  les({ id: 'm1', track: 'mcu', t: T('Hello, microcontroller: Blink', 'Hallo Mikrocontroller: Blinken'),
    b: { en: ['A **microcontroller** is a tiny computer with pins that it can switch on and off by itself. You tell it what to do with a **program**.', 'Every program has `setup()` — runs once — and `loop()` — runs again and again forever. This one switches pin 13 HIGH (5 V) and LOW (0 V) every half second.', 'Tap the board and choose **Edit code** to see and change the program.'], de: ['Ein **Mikrocontroller** ist ein winziger Computer mit Pins, die er selbst ein- und ausschalten kann. Was er tun soll, sagst du ihm mit einem **Programm**.', 'Jedes Programm hat `setup()` – läuft einmal – und `loop()` – läuft immer wieder. Dieses schaltet Pin 13 jede halbe Sekunde auf HIGH (5 V) und LOW (0 V).', 'Tippe das Board an und wähle **Code bearbeiten**, um das Programm zu sehen und zu ändern.'] },
    c: mcuLeds([[13, 'red']], [], [], DL.CODE.blink),
    tasks: [{ t: T('Watch the LED blink.', 'Sieh der LED beim Blinken zu.'), ok: function (a) { return blinks(a, 'L0', 'b') >= 3; } },
      { t: T('Change both `delay(500)` to `delay(100)` and press **Upload & run**.', 'Ändere beide `delay(500)` zu `delay(100)` und tippe auf **Hochladen & starten**.'), ok: function (a) { return hasCode(a, 'M', /delay\(100\).*delay\(100\)/) && !a.st('M').err; } }],
    m: { en: ['HIGH = 5 V, LOW = 0 V', 'I_LED = (5 V − 2 V) / 220 Ω ≈ 14 mA'], de: ['HIGH = 5 V, LOW = 0 V', 'I_LED = (5 V − 2 V) / 220 Ω ≈ 14 mA'] },
    q: q(T('How often does `setup()` run?', 'Wie oft läuft `setup()`?'), [T('Once', 'Einmal'), T('Forever', 'Immer wieder'), T('Every 500 ms', 'Alle 500 ms')], 0) });

  les({ id: 'm2', track: 'mcu', t: T('Traffic light', 'Ampel'),
    b: { en: ['Three LEDs, three pins, one sequence. The program uses a **function** `light()` so each phase is one short line.', 'Can you change the timing so green lasts longer?'], de: ['Drei LEDs, drei Pins, eine Abfolge. Das Programm nutzt eine **Funktion** `light()`, damit jede Phase nur eine kurze Zeile ist.', 'Kannst du die Zeiten ändern, damit Grün länger dauert?'] },
    c: mcuLeds([[12, 'red', 'red'], [11, 'yellow', 'yellow'], [10, 'green', 'green']], [], [], DL.CODE.traffic),
    tasks: [{ t: T('Wait for **green**.', 'Warte auf **Grün**.'), ok: function (a) { return a.lit('L2'); } },
      { t: T('Make green last **5000 ms** and upload.', 'Lass Grün **5000 ms** dauern und lade hoch.'), ok: function (a) { return hasCode(a, 'M', /light\(LOW, ?LOW, ?HIGH, ?5000\)/) && !a.st('M').err; } }],
    m: { en: ['Cycle = 3 + 1 + 3 + 1 = 8 s'], de: ['Zyklus = 3 + 1 + 3 + 1 = 8 s'] },
    q: q(T('What is a function good for?', 'Wofür ist eine Funktion gut?'), [T('Re-using a block of code', 'Einen Codeblock wiederzuverwenden'), T('Making the LED brighter', 'Die LED heller zu machen'), T('Nothing', 'Für nichts')], 0) });

  les({ id: 'm3', track: 'mcu', t: T('Reading a button', 'Einen Taster lesen'),
    b: { en: ['Pins can also be **inputs**. `digitalRead()` tells you whether a pin is HIGH or LOW.', '`INPUT_PULLUP` switches on a resistor inside the chip that pulls the pin HIGH — so the button only has to connect the pin to GND. Pressed = LOW.'], de: ['Pins können auch **Eingänge** sein. `digitalRead()` sagt dir, ob ein Pin HIGH oder LOW ist.', '`INPUT_PULLUP` schaltet einen Widerstand im Chip ein, der den Pin auf HIGH zieht – der Taster muss den Pin also nur mit GND verbinden. Gedrückt = LOW.'] },
    c: mcuLeds([[13, 'green']], [['K', 'button', 9, -9, 1]], [['M.D2', 'K.1', 'blue'], ['K.2', 'M.0', 'black']], DL.CODE.button),
    tasks: [{ t: T('Hold the button: the LED lights.', 'Halte den Taster: Die LED leuchtet.'), ok: function (a) { return !!a.st('K').pressed && a.lit('L0'); } },
      { t: T('Invert it: change the code so the LED is on when the button is **not** pressed.', 'Dreh es um: Ändere den Code, sodass die LED leuchtet, wenn der Taster **nicht** gedrückt ist.'), ok: function (a) { return !a.st('K').pressed && a.lit('L0') && !a.st('M').err; } }],
    m: { en: ['Released: pin = HIGH (pull-up)', 'Pressed: pin = LOW (connected to GND)'], de: ['Losgelassen: Pin = HIGH (Pull-up)', 'Gedrückt: Pin = LOW (mit GND verbunden)'] },
    q: q(T('With INPUT_PULLUP, a pressed button reads…', 'Mit INPUT_PULLUP liest ein gedrückter Taster…'), [T('HIGH', 'HIGH'), T('LOW', 'LOW')], 1) });

  les({ id: 'm4', track: 'mcu', t: T('analogRead and the serial monitor', 'analogRead und der serielle Monitor'),
    b: { en: ['`analogRead(A0)` measures the voltage on A0 and gives a number from **0** (0 V) to **1023** (5 V).', '`Serial.println()` sends text back to your computer. Open **Edit code** to see the **serial monitor** below the code.'], de: ['`analogRead(A0)` misst die Spannung an A0 und liefert eine Zahl von **0** (0 V) bis **1023** (5 V).', '`Serial.println()` schickt Text an deinen Computer. Öffne **Code bearbeiten**, um den **seriellen Monitor** unter dem Code zu sehen.'] },
    c: { parts: [['M', 'mcu', 0, 0, 0, { code: DL.CODE.pot }], ['P', 'pot', -2, 10, 0, { R: 10000, pos: 30 }]], wires: [['P.B', 'M.5V', 'red'], ['P.A', 'M.15', 'black'], ['P.W', 'M.A0', 'yellow']] },
    tasks: [{ t: T('Turn the pot fully up: the reading goes above **1000**.', 'Dreh das Poti ganz auf: Der Wert steigt über **1000**.'), ok: function (a) { return lastNum(a, 'M') > 1000; } },
      { t: T('Turn it to read about **512** (2.5 V).', 'Dreh es auf etwa **512** (2,5 V).'), ok: function (a) { return near(lastNum(a, 'M'), 512, 25); } }],
    m: { en: ['value = V / 5 V × 1023', '2.5 V → 511'], de: ['Wert = U / 5 V × 1023', '2,5 V → 511'] },
    q: q(T('analogRead returns 1023. What voltage is on the pin?', 'analogRead liefert 1023. Welche Spannung liegt an?'), [T('1 V', '1 V'), T('2.5 V', '2,5 V'), T('5 V', '5 V')], 2) });

  les({ id: 'm5', track: 'mcu', t: T('PWM: fading an LED', 'PWM: eine LED dimmen'),
    b: { en: ['A digital pin can only be on or off. But switching it very fast and changing how long it is on — **PWM** — makes the LED look dimmer or brighter.', '`analogWrite(pin, 0…255)` sets the on-time. 127 means on half the time.'], de: ['Ein Digitalpin kann nur an oder aus. Schaltet man aber sehr schnell und ändert, wie lange er an ist – **PWM** –, wirkt die LED dunkler oder heller.', '`analogWrite(pin, 0…255)` legt die Einschaltzeit fest. 127 heißt: halb so lange an.'] },
    c: mcuLeds([[9, 'red']], [], [], DL.CODE.fade),
    tasks: [{ t: T('Watch the LED fade up and down.', 'Sieh, wie die LED auf- und abblendet.'), ok: function (a) { var b = a.st('L0').bright || 0; return seen(a, 'lo', b < 0.2) && seen(a, 'hi', b > 0.8); } },
      { t: T('Make it fade faster: change `delay(20)` to `delay(5)`.', 'Lass es schneller blenden: Ändere `delay(20)` zu `delay(5)`.'), ok: function (a) { return hasCode(a, 'M', /delay\(5\)/) && !a.st('M').err; } }],
    m: { en: ['duty = value / 255', 'V_avg = 5 V × duty', '127 → 50 % → 2.5 V'], de: ['Tastgrad = Wert / 255', 'U_mittel = 5 V × Tastgrad', '127 → 50 % → 2,5 V'] },
    q: q(T('analogWrite(9, 255) means…', 'analogWrite(9, 255) bedeutet…'), [T('always on', 'immer an'), T('half on', 'halb an'), T('off', 'aus')], 0) });

  les({ id: 'm6', track: 'mcu', t: T('Smart night light', 'Schlaues Nachtlicht'),
    b: { en: ['Combine a sensor and an output: the board reads the LDR divider on A0 and switches the LED when it gets dark.', 'Unlike the transistor version, the threshold is just a number in the code.'], de: ['Kombiniere Sensor und Ausgang: Das Board liest den LDR-Teiler an A0 und schaltet die LED ein, wenn es dunkel wird.', 'Anders als bei der Transistor-Version ist die Schwelle nur eine Zahl im Code.'] },
    c: mcuLeds([[13, 'yellow']], [['R', 'resistor', -4, 11, 0, { R: 10000 }], ['D', 'ldr', 3, 11, 0, { light: 70 }]], [['R.1', 'M.5V', 'red'], ['R.2', 'D.1', 'yellow'], ['D.2', 'M.15', 'black'], ['R.2', 'M.A0', 'yellow']], DL.CODE.night),
    tasks: [{ t: T('Make it dark (light < 20 %): the LED switches on.', 'Mach es dunkel (Licht < 20 %): Die LED geht an.'), ok: function (a) { return +a.prop('D', 'light') < 20 && a.lit('L0'); } },
      { t: T('Change `threshold` to 800 and upload.', 'Ändere `threshold` auf 800 und lade hoch.'), ok: function (a) { return hasCode(a, 'M', /threshold = 800/) && !a.st('M').err; } }],
    m: { en: ['dark → R_LDR high → A0 high'], de: ['dunkel → R_LDR hoch → A0 hoch'] },
    q: q(T('Why is a threshold in code handy?', 'Warum ist eine Schwelle im Code praktisch?'), [T('You can change it without new parts', 'Man kann sie ohne neue Bauteile ändern'), T('It is faster than light', 'Sie ist schneller als Licht'), T('It needs no power', 'Sie braucht keinen Strom')], 0) });

  les({ id: 'm7', track: 'mcu', t: T('Servo control', 'Servo steuern'),
    b: { en: ['A **servo** turns to an exact angle between 0° and 180°. It has three wires: GND, + (5 V) and SIG.', 'The program maps the pot reading (0–1023) to an angle (0–180) with `map()`.'], de: ['Ein **Servo** dreht sich auf einen genauen Winkel zwischen 0° und 180°. Er hat drei Kabel: GND, + (5 V) und SIG.', 'Das Programm rechnet den Poti-Wert (0–1023) mit `map()` in einen Winkel (0–180) um.'] },
    c: { parts: [['M', 'mcu', 0, 0, 0, { code: DL.CODE.servo }], ['P', 'pot', -2, 10, 0, { R: 10000, pos: 50 }], ['S', 'servo', 4, -12, 0]], wires: [['P.B', 'M.5V', 'red'], ['P.A', 'M.15', 'black'], ['P.W', 'M.A0', 'yellow'], ['S.GND', 'M.0', 'black'], ['S.+', 'M.5V', 'red'], ['S.SIG', 'M.D9', 'orange']] },
    tasks: [{ t: T('Turn the pot to point the servo to **0°**.', 'Dreh das Poti, damit der Servo auf **0°** zeigt.'), ok: function (a) { return (a.st('S').a || 99) < 8; } },
      { t: T('Now to **180°**.', 'Jetzt auf **180°**.'), ok: function (a) { return (a.st('S').a || 0) > 172; } }],
    m: { en: ['angle = value × 180 / 1023', 'map(512, 0, 1023, 0, 180) = 90'], de: ['Winkel = Wert × 180 / 1023', 'map(512, 0, 1023, 0, 180) = 90'] },
    q: q(T('What does map(0, 0, 1023, 0, 180) return?', 'Was liefert map(0, 0, 1023, 0, 180)?'), [T('0', '0'), T('90', '90'), T('180', '180')], 0) });

  les({ id: 'm8', track: 'mcu', t: T('Making music', 'Musik machen'),
    b: { en: ['`tone(pin, frequency)` makes a pin buzz at a certain pitch. An **array** stores the notes of a scale: C, D, E, F, G, A, B, C.', 'Switch on **Sound** in the settings to hear it.'], de: ['`tone(pin, frequenz)` lässt einen Pin in einer bestimmten Tonhöhe summen. Ein **Array** speichert die Töne einer Tonleiter: C, D, E, F, G, A, H, C.', 'Schalte in den Einstellungen den **Ton** ein, um es zu hören.'] },
    c: { parts: [['M', 'mcu', 0, 0, 0, { code: DL.CODE.melody }], ['Z', 'buzzer', -1, -11, 0]], wires: [['M.D8', 'Z.+', 'orange'], ['Z.−', 'M.0', 'black']] },
    tasks: [{ t: T('Listen to the scale.', 'Hör dir die Tonleiter an.'), ok: function (a) { return seen(a, 'z', a.st('Z').on) && a.t > 2.5; } },
      { t: T('Change the first note to 523 (a high C) and upload.', 'Ändere den ersten Ton auf 523 (hohes C) und lade hoch.'), ok: function (a) { return hasCode(a, 'M', /notes\[\] = \{ ?523/) && !a.st('M').err; } }],
    m: { en: ['A4 = 440 Hz', 'One octave up = × 2'], de: ['a’ = 440 Hz', 'Eine Oktave höher = × 2'] },
    q: q(T('A note at 440 Hz one octave higher is…', 'Ein Ton bei 440 Hz eine Oktave höher hat…'), [T('220 Hz', '220 Hz'), T('880 Hz', '880 Hz'), T('441 Hz', '441 Hz')], 1) });

  les({ id: 'm9', track: 'mcu', t: T('Counting on a display', 'Zählen auf einer Anzeige'),
    b: { en: ['Four pins send a number in binary to the decoder, which lights the right segments. `bitRead(v, b)` picks bit b of a number.', 'The `%` (modulo) operator makes the count wrap from 9 back to 0.'], de: ['Vier Pins schicken eine Zahl binär an den Decoder, der die richtigen Segmente einschaltet. `bitRead(v, b)` holt Bit b aus einer Zahl.', 'Der Operator `%` (Modulo) lässt den Zähler von 9 zurück auf 0 springen.'] },
    c: { parts: [['M', 'mcu', 0, 0, 0, { code: DL.CODE.counter }], ['D', 'decoder', 10, -14, 0], ['S', 'sevenseg', 20, -14, 0]],
      wires: [['M.D2', 'D.A'], ['M.D3', 'D.B'], ['M.D4', 'D.C'], ['M.D5', 'D.D'], ['D.a', 'S.a'], ['D.b', 'S.b'], ['D.c', 'S.c'], ['D.d', 'S.d'], ['D.e', 'S.e'], ['D.f', 'S.f'], ['D.g', 'S.g'], ['S.7', 'M.0', 'black']] },
    tasks: [{ t: T('Watch it count up to **9**.', 'Sieh zu, wie es bis **9** zählt.'), ok: function (a) { return a.st('D').n === 9; } },
      { t: T('Make it count to **F** (15): change `% 10` to `% 16`.', 'Lass es bis **F** (15) zählen: Ändere `% 10` zu `% 16`.'), ok: function (a) { return a.st('D').n === 15; } }],
    m: { en: ['9 = 1001₂ → pins 5,4,3,2 = 1,0,0,1', '(9 + 1) % 10 = 0'], de: ['9 = 1001₂ → Pins 5,4,3,2 = 1,0,0,1', '(9 + 1) % 10 = 0'] },
    q: q(T('What is 17 % 10?', 'Was ist 17 % 10?'), [T('1', '1'), T('7', '7'), T('1.7', '1,7')], 1) });

  les({ id: 'm10', track: 'mcu', t: T('Temperature logger', 'Temperatur-Logger'),
    b: { en: ['The sensor gives 10 mV per °C. The program turns the reading back into degrees using **float** (decimal) maths and prints it.', 'Heat the sensor and watch the log in the serial monitor.'], de: ['Der Sensor liefert 10 mV pro °C. Das Programm rechnet den Messwert mit **float** (Kommazahlen) zurück in Grad und gibt ihn aus.', 'Erwärme den Sensor und beobachte das Protokoll im seriellen Monitor.'] },
    c: { parts: [['M', 'mcu', 0, 0, 0, { code: DL.CODE.temp }], ['T', 'tempsensor', -2, 11, 0, { T: 22 }]], wires: [['T.+', 'M.5V', 'red'], ['T.GND', 'M.15', 'black'], ['T.OUT', 'M.A0', 'yellow']] },
    tasks: [{ t: T('Heat the sensor to **50 °C** and see it in the log.', 'Erwärme den Sensor auf **50 °C** und sieh es im Protokoll.'), ok: function (a) { return near(lastNum(a, 'M'), 50, 1.5); } }],
    m: { en: ['raw = 0.5 V / 5 V × 1023 ≈ 102', '°C = raw × 5 / 1023 × 100'], de: ['roh = 0,5 V / 5 V × 1023 ≈ 102', '°C = roh × 5 / 1023 × 100'] },
    q: q(T('The sensor outputs 0.31 V. Temperature?', 'Der Sensor gibt 0,31 V aus. Temperatur?'), [T('3.1 °C', '3,1 °C'), T('31 °C', '31 °C'), T('310 °C', '310 °C')], 1) });

  /* ====================== PROJECTS ====================== */
  les({ id: 'p1', track: 'projects', t: T('Motor speed controller', 'Motordrehzahlregler'),
    b: { en: ['A microcontroller pin can’t power a motor, but it can tell a **MOSFET** to. With PWM the motor speed follows the potentiometer.', 'Note the flyback diode across the motor and the separate 9 V battery for the motor.'], de: ['Ein Mikrocontroller-Pin kann keinen Motor versorgen, aber einem **MOSFET** sagen, dass er es tun soll. Mit PWM folgt die Drehzahl dem Poti.', 'Beachte die Freilaufdiode am Motor und die eigene 9-V-Batterie für den Motor.'] },
    c: { parts: [['M', 'mcu', 0, 0, 0, { code: DL.CODE.motor }], ['P', 'pot', -2, 10, 0, { R: 10000, pos: 20 }], ['B', 'battery', 16, -6, 1, { V: 9 }], ['Q', 'nmos', 8, -10, 0], ['RG', 'resistor', 3, -13, 3, { R: 220 }], ['Mo', 'motor', 8, -18, 1], ['D', 'diode', 13, -18, 3, { model: '1N4001' }]],
      wires: [['P.B', 'M.5V', 'red'], ['P.A', 'M.15', 'black'], ['P.W', 'M.A0', 'yellow'], ['M.D9', 'RG.1', 'orange'], ['RG.2', 'Q.G', 'orange'], ['Q.S', 'M.0', 'black'], ['B.−', 'M.0', 'black'], ['B.+', 'Mo.1', 'red'], ['Mo.2', 'Q.D'], ['D.K', 'Mo.1', 'red'], ['D.A', 'Mo.2']] },
    tasks: [{ t: T('Turn the pot up: the motor speeds up.', 'Dreh das Poti auf: Der Motor wird schneller.'), ok: function (a) { return +a.prop('P', 'pos') > 80 && a.I('Mo') > 0.1; } },
      { t: T('Turn it down to stop the motor.', 'Dreh es herunter, um den Motor anzuhalten.'), ok: function (a) { return +a.prop('P', 'pos') < 5 && a.I('Mo') < 0.02 && a.memo.p1; } }],
    m: { en: ['V_motor,avg = 9 V × duty', 'duty = analogRead / 1023'], de: ['U_Motor,mittel = 9 V × Tastgrad', 'Tastgrad = analogRead / 1023'] },
    q: q(T('Why does the motor have its own battery?', 'Warum hat der Motor eine eigene Batterie?'), [T('It needs more current than the board can give', 'Er braucht mehr Strom, als das Board liefern kann'), T('For decoration', 'Zur Dekoration'), T('To make it spin backwards', 'Damit er rückwärts dreht')], 0) });
  L[L.length - 1].tasks[0].ok = function (a) { var ok = +a.prop('P', 'pos') > 80 && a.I('Mo') > 0.1; if (ok) a.memo.p1 = 1; return ok; };

  les({ id: 'p2', track: 'projects', t: T('5 V power supply', '5-V-Netzteil'),
    b: { en: ['A **voltage regulator** such as the 7805 turns a higher, varying voltage into a steady 5 V. Capacitors on both sides keep it stable.', 'Vary the input between 7 V and 15 V; the output doesn’t care. Below about 7 V it can’t keep up — that is its **dropout**.'], de: ['Ein **Spannungsregler** wie der 7805 macht aus einer höheren, schwankenden Spannung stabile 5 V. Kondensatoren auf beiden Seiten halten ihn ruhig.', 'Ändere den Eingang zwischen 7 V und 15 V; dem Ausgang ist das egal. Unter etwa 7 V schafft er es nicht mehr – das ist sein **Dropout**.'] },
    c: { parts: [['B', 'psu', -12, 0, 0, { V: 12 }], ['C1', 'ecap', -4, 3, 3, { C: 0.0001 }], ['U', 'reg7805', 1, -3, 0], ['C2', 'ecap', 6, 3, 3, { C: 0.0001 }], ['R', 'resistor', 11, -1, 1, { R: 220 }], ['L', 'led', 11, 5, 1, { color: 'green' }], ['V', 'voltmeter', 18, 2, 0]],
      wires: [['B.+', 'U.IN', 'red'], ['U.IN', 'C1.+', 'red'], ['C1.−', 'B.−', 'black'], ['U.GND', 'B.−', 'black'], ['U.OUT', 'C2.+', 'orange'], ['C2.−', 'B.−', 'black'], ['U.OUT', 'R.1', 'orange'], ['R.2', 'L.A'], ['L.K', 'B.−', 'black'], ['V.+', 'U.OUT', 'orange'], ['V.−', 'B.−', 'black']] },
    tasks: [{ t: T('Set the input to **9 V** and then **15 V** — the output stays at 5 V.', 'Stelle den Eingang auf **9 V** und dann **15 V** – der Ausgang bleibt bei 5 V.'), ok: function (a) { return seen(a, 'a', near(+a.prop('B', 'V'), 9, 0.3)) && +a.prop('B', 'V') >= 15 && near(a.val('V'), 5, 0.15); } },
      { t: T('Drop the input to **5 V**: the regulator can’t hold 5 V any more.', 'Senke den Eingang auf **5 V**: Der Regler kann die 5 V nicht mehr halten.'), ok: function (a) { return +a.prop('B', 'V') <= 5.5 && a.val('V') < 4.5; } }],
    m: { en: ['V_in ≥ V_out + 2 V (dropout)', 'P_loss = (V_in − V_out) × I'], de: ['U_ein ≥ U_aus + 2 V (Dropout)', 'P_Verlust = (U_ein − U_aus) × I'] },
    q: q(T('12 V in, 5 V out, 0.5 A. How much heat does the regulator make?', '12 V rein, 5 V raus, 0,5 A. Wie viel Wärme erzeugt der Regler?'), [T('2.5 W', '2,5 W'), T('3.5 W', '3,5 W'), T('6 W', '6 W')], 1) });

  les({ id: 'p3', track: 'projects', t: T('Alarm system', 'Alarmanlage'),
    b: { en: ['A full little alarm system: a **PIR sensor** triggers it, an LED flashes and a buzzer beeps until you press the **reset** button. The program remembers the alarm in a `bool` variable.'], de: ['Eine komplette kleine Alarmanlage: Ein **PIR-Sensor** löst aus, eine LED blinkt und ein Summer piept, bis du den **Reset**-Taster drückst. Das Programm merkt sich den Alarm in einer `bool`-Variablen.'] },
    c: { parts: [['M', 'mcu', 0, 0, 0, { code: DL.CODE.alarm }], ['P', 'pir', 7, -13, 0], ['K', 'button', 1, -12, 1, {}, 'reset'], ['R', 'resistor', -6, -10, 3, { R: 220 }], ['L', 'led', -6, -15, 3, { color: 'red' }], ['Z', 'buzzer', -13, -11, 1]],
      wires: [['P.+', 'M.5V', 'red'], ['P.GND', 'M.0', 'black'], ['P.OUT', 'M.D2', 'yellow'], ['M.D3', 'K.1', 'blue'], ['K.2', 'M.0', 'black'], ['M.D13', 'R.1', 'orange'], ['R.2', 'L.A'], ['L.K', 'M.0', 'black'], ['M.D8', 'Z.+', 'orange'], ['Z.−', 'M.0', 'black']] },
    tasks: [{ t: T('Tap the motion sensor: the alarm goes off.', 'Tippe den Bewegungsmelder an: Der Alarm geht los.'), ok: function (a) { return /ALARM/.test(serial(a, 'M')) && seen(a, 'z', a.st('Z').on); } },
      { t: T('Turn the sensor off again and press **reset**.', 'Schalte den Sensor wieder aus und drücke **reset**.'), ok: function (a) { return !a.prop('P', 'motion') && !!a.st('K').pressed && a.memo.z; } }],
    m: { en: ['alarm = alarm OR motion', 'reset → alarm = false'], de: ['alarm = alarm ODER Bewegung', 'Reset → alarm = false'] },
    q: q(T('Why does the alarm keep beeping after the person has left?', 'Warum piept der Alarm weiter, wenn die Person weg ist?'), [T('The variable `alarm` stays true until reset', 'Die Variable `alarm` bleibt bis zum Reset true'), T('The sensor is broken', 'Der Sensor ist kaputt'), T('The buzzer is stuck', 'Der Summer klemmt')], 0) });

  les({ id: 'p4', track: 'projects', t: T('Automatic fan', 'Automatischer Lüfter'),
    b: { en: ['Put it all together: the board reads the temperature, compares it with a limit and switches a fan motor through a MOSFET.', 'Change the limit in the code to make your own climate control.'], de: ['Alles zusammen: Das Board liest die Temperatur, vergleicht sie mit einer Grenze und schaltet über einen MOSFET einen Lüftermotor.', 'Ändere die Grenze im Code für deine eigene Klimasteuerung.'] },
    c: { parts: [['M', 'mcu', 0, 0, 0, { code: DL.CODE.fan }], ['T', 'tempsensor', -2, 11, 0, { T: 24 }], ['B', 'battery', 16, -6, 1, { V: 9 }], ['Q', 'nmos', 8, -10, 0], ['RG', 'resistor', 3, -13, 3, { R: 220 }], ['F', 'motor', 8, -18, 1, {}, 'fan'], ['D', 'diode', 13, -18, 3, { model: '1N4001' }]],
      wires: [['T.+', 'M.5V', 'red'], ['T.GND', 'M.15', 'black'], ['T.OUT', 'M.A0', 'yellow'], ['M.D9', 'RG.1', 'orange'], ['RG.2', 'Q.G', 'orange'], ['Q.S', 'M.0', 'black'], ['B.−', 'M.0', 'black'], ['B.+', 'F.1', 'red'], ['F.2', 'Q.D'], ['D.K', 'F.1', 'red'], ['D.A', 'F.2']] },
    tasks: [{ t: T('Heat the sensor above **30 °C**: the fan starts.', 'Erwärme den Sensor über **30 °C**: Der Lüfter startet.'), ok: function (a) { return +a.prop('T', 'T') > 30 && a.I('F') > 0.05; } },
      { t: T('Change `limit` to 40.0 and upload.', 'Ändere `limit` auf 40.0 und lade hoch.'), ok: function (a) { return hasCode(a, 'M', /limit = 40/) && !a.st('M').err; } }],
    m: { en: ['°C = analogRead × 500 / 1023'], de: ['°C = analogRead × 500 / 1023'] },
    q: q(T('What part actually switches the fan current?', 'Welches Bauteil schaltet den Lüfterstrom?'), [T('The microcontroller pin', 'Der Mikrocontroller-Pin'), T('The MOSFET', 'Der MOSFET'), T('The sensor', 'Der Sensor')], 1) });

  /* ====================== home demo, starter, examples ====================== */
  DL.HERO = mcuLeds([[12, 'red', 'red'], [11, 'yellow', 'yellow'], [10, 'green', 'green']], [], [], DL.CODE.traffic);
  DL.STARTER = { parts: [['B', 'battery', -8, 0, 1, { V: 9 }, 'battery'], ['S', 'switch', -3, -5, 0, {}, 'switch'], ['R', 'resistor', 3, -5, 0, { R: 470 }], ['L', 'led', 7, 0, 1, { color: 'green' }], ['N', 'note', 0, 6, 0, { text: 'Tap the switch! Then add parts from “Parts”.' }]],
    wires: [['B.+', 'S.1', 'red'], ['S.2', 'R.1', 'red'], ['R.2', 'L.A', 'red'], ['L.K', 'B.−', 'black']] };
  function lc(id) { return L.filter(function (l) { return l.id === id; })[0].c; }
  DL.EXAMPLES = [
    { t: T('Traffic light', 'Ampel'), d: T('Microcontroller with three LEDs.', 'Mikrocontroller mit drei LEDs.'), c: DL.HERO },
    { t: T('Binary counter', 'Binärzähler'), d: T('Clock, counter, decoder and display.', 'Takt, Zähler, Decoder und Anzeige.'), c: lc('g7') },
    { t: T('555 blinker', '555-Blinker'), d: T('The classic astable timer.', 'Der klassische astabile Timer.'), c: lc('n1') },
    { t: T('Night light', 'Nachtlicht'), d: T('LDR + transistor, switches on in the dark.', 'LDR + Transistor, schaltet im Dunkeln ein.'), c: lc('t3') },
    { t: T('Mains power supply', 'Netzteil'), d: T('Bridge rectifier with smoothing.', 'Brückengleichrichter mit Glättung.'), c: lc('l7') },
    { t: T('Thermostat', 'Thermostat'), d: T('Comparator, relay and heater.', 'Komparator, Relais und Heizung.'), c: lc('o5') },
    { t: T('Alarm system', 'Alarmanlage'), d: T('PIR, buzzer and microcontroller.', 'PIR, Summer und Mikrocontroller.'), c: lc('p3') },
    { t: T('Motor speed control', 'Motordrehzahl'), d: T('PWM and a MOSFET.', 'PWM und ein MOSFET.'), c: lc('p1') },
    { t: T('Half adder', 'Halbaddierer'), d: T('Binary addition with gates.', 'Binäre Addition mit Gattern.'), c: lc('g5') },
    { t: T('Staircase light', 'Treppenlicht'), d: T('Two changeover switches.', 'Zwei Umschalter.'), c: lc('s2') },
    { t: T('Colour mixer', 'Farbmischer'), d: T('RGB LED with three pots.', 'RGB-LED mit drei Potis.'), c: lc('l4') },
    { t: T('Servo control', 'Servosteuerung'), d: T('Pot → microcontroller → servo.', 'Poti → Mikrocontroller → Servo.'), c: lc('m7') }
  ];
  DL.EXAMPLES_CODE = [
    { t: T('Blink', 'Blinken'), code: DL.CODE.blink }, { t: T('Traffic light', 'Ampel'), code: DL.CODE.traffic }, { t: T('Button', 'Taster'), code: DL.CODE.button },
    { t: T('Read a pot', 'Poti lesen'), code: DL.CODE.pot }, { t: T('Fade (PWM)', 'Dimmen (PWM)'), code: DL.CODE.fade }, { t: T('Night light', 'Nachtlicht'), code: DL.CODE.night },
    { t: T('Servo', 'Servo'), code: DL.CODE.servo }, { t: T('Melody', 'Melodie'), code: DL.CODE.melody }, { t: T('7-segment counter', '7-Segment-Zähler'), code: DL.CODE.counter },
    { t: T('Temperature', 'Temperatur'), code: DL.CODE.temp }, { t: T('Motor speed', 'Motordrehzahl'), code: DL.CODE.motor }, { t: T('Alarm', 'Alarm'), code: DL.CODE.alarm }, { t: T('Fan', 'Lüfter'), code: DL.CODE.fan }
  ];
  // Static, trusted HTML (no user data).
  DL.CODE_HELP_HTML = function () {
    var de = (document.documentElement.lang || 'en') === 'de';
    var rows = [
      ['pinMode(pin, OUTPUT | INPUT | INPUT_PULLUP)', de ? 'Pin als Ausgang oder Eingang einstellen' : 'Make a pin an output or an input'],
      ['digitalWrite(pin, HIGH | LOW)', de ? 'Ausgang auf 5 V oder 0 V' : 'Set an output to 5 V or 0 V'],
      ['digitalRead(pin)', de ? 'Eingang lesen: HIGH oder LOW' : 'Read an input: HIGH or LOW'],
      ['analogRead(A0 … A5)', de ? 'Spannung messen: 0 … 1023' : 'Measure a voltage: 0 … 1023'],
      ['analogWrite(pin, 0 … 255)', de ? 'PWM: Helligkeit / Drehzahl' : 'PWM: brightness / speed'],
      ['delay(ms) · millis() · micros()', de ? 'Warten · Zeit seit Start' : 'Wait · time since start'],
      ['tone(pin, Hz) · noTone(pin)', de ? 'Ton auf einem Summer' : 'Play a tone on a buzzer'],
      ['servoWrite(pin, 0 … 180)', de ? 'Servo-Winkel (DIYLab-Hilfsfunktion)' : 'Servo angle (DIYLab helper)'],
      ['Serial.begin(9600) · Serial.print(x) · Serial.println(x)', de ? 'Text an den seriellen Monitor' : 'Send text to the serial monitor'],
      ['map(x, a, b, c, d) · constrain(x, lo, hi)', de ? 'Bereich umrechnen · begrenzen' : 'Re-scale a range · clamp'],
      ['min · max · abs · sqrt · pow · sin · cos · random(a, b)', de ? 'Mathematik' : 'Maths'],
      ['bitRead(x, n)', de ? 'Bit n einer Zahl' : 'Bit n of a number'],
      ['int · long · float · bool · byte · String · arrays', de ? 'Datentypen' : 'Data types'],
      ['if / else · for · while · do · switch · break · continue · return', de ? 'Ablaufsteuerung' : 'Control flow'],
      ['#define NAME value · const · static', de ? 'Konstanten und statische Variablen' : 'Constants and static variables']
    ];
    var h = '<p>' + (de ? 'DIYLab versteht eine Arduino-ähnliche Teilmenge von C/C++. Pins: D2–D13, A0–A5 (A0–A5 auch als Digitalpins 14–19).' : 'DIYLab understands an Arduino-style subset of C/C++. Pins: D2–D13, A0–A5 (A0–A5 also work as digital pins 14–19).') + '</p><table class="pintab">';
    rows.forEach(function (r) { h += '<tr><td><code>' + r[0] + '</code></td><td>' + r[1] + '</td></tr>'; });
    return h + '</table><p class="hint">' + (de ? 'Tipp: Strg+Enter lädt den Code hoch.' : 'Tip: Ctrl+Enter uploads the code.') + '</p>';
  };
})();
