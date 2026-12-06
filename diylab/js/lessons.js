/* DIYLab — learning tracks and lessons, part 1 (basics … sensors).
 * Each lesson: id, track, t (title), b (body paragraphs), c (circuit, see DL.mk), tasks [{t, ok(api)}], m (maths lines), q (quiz).
 * Texts in English and German; other languages fall back to English. */
(function () {
  var DL = window.DL;
  function T(en, de) { return { en: en, de: de }; }
  DL.TRACKS = [
    { id: 'basics', t: T('Circuit basics', 'Grundlagen'), d: T('Voltage, current, resistance and your first circuits.', 'Spannung, Strom, Widerstand und deine ersten Stromkreise.'), color: '#0e9f8f' },
    { id: 'resistors', t: T('Resistors', 'Widerstände'), d: T('Ohm’s law, colour codes, dividers and sensors.', 'Ohmsches Gesetz, Farbcode, Spannungsteiler und Sensoren.'), color: '#c0812b' },
    { id: 'leds', t: T('Diodes & LEDs', 'Dioden & LEDs'), d: T('One-way streets for current — and light.', 'Einbahnstraßen für Strom – und Licht.'), color: '#e0393e' },
    { id: 'caps', t: T('Capacitors', 'Kondensatoren'), d: T('Storing charge, timing and smoothing.', 'Ladung speichern, Zeiten und Glätten.'), color: '#2f6fe0' },
    { id: 'switches', t: T('Switches & relays', 'Schalter & Relais'), d: T('Control circuits by hand or with a magnet.', 'Stromkreise von Hand oder per Magnet steuern.'), color: '#7b5be0' },
    { id: 'transistors', t: T('Transistors', 'Transistoren'), d: T('Small currents controlling big ones.', 'Kleine Ströme steuern große.'), color: '#d8487f' },
    { id: 'sensors', t: T('Sensors', 'Sensoren'), d: T('Light, heat and motion become voltages.', 'Licht, Wärme und Bewegung werden zu Spannungen.'), color: '#26a556' },
    { id: 'opamps', t: T('Op-amps', 'Operationsverstärker'), d: T('Compare, buffer and amplify signals.', 'Signale vergleichen, puffern und verstärken.'), color: '#e08a1a' },
    { id: 'timer', t: T('The 555 timer', 'Der 555-Timer'), d: T('Blinkers, beepers and pulses.', 'Blinker, Piepser und Impulse.'), color: '#9149d8' },
    { id: 'logic', t: T('Digital logic', 'Digitale Logik'), d: T('Gates, memory and counting in binary.', 'Gatter, Speicher und binäres Zählen.'), color: '#1c8fbf' },
    { id: 'mcu', t: T('Microcontroller', 'Mikrocontroller'), d: T('Program a board to read sensors and drive outputs.', 'Programmiere ein Board, das Sensoren liest und Ausgänge steuert.'), color: '#0b7a6e' },
    { id: 'projects', t: T('Projects', 'Projekte'), d: T('Put everything together.', 'Alles zusammen anwenden.'), color: '#6b7685' }
  ];
  var L = DL.LESSONS = [];
  function les(o) { L.push(o); }
  function q(qq, answers, ok) { return { q: qq, a: answers, ok: ok }; }
  // helpers for tasks
  function seen(a, key, cond) { if (cond) a.memo[key] = 1; return !!a.memo[key]; }
  function near(x, y, tol) { return Math.abs(x - y) <= tol; }

  /* ====================== BASICS ====================== */
  les({ id: 'b1', track: 'basics', t: T('What is a circuit?', 'Was ist ein Stromkreis?'),
    b: { en: ['Electricity only flows when it can go **all the way round**: from the battery’s **+**, through the lamp and back to the **−**. That closed path is a **circuit**.', 'A switch is a gap you can open and close. Open: no path, no current, the lamp is dark. Closed: the circuit is complete and the lamp lights up.', 'The little moving dots show the current. Watch them start and stop.'],
      de: ['Strom fließt nur, wenn er **ganz herum** kann: vom **+** der Batterie durch die Lampe zurück zum **−**. Dieser geschlossene Weg ist ein **Stromkreis**.', 'Ein Schalter ist eine Lücke, die du öffnen und schließen kannst. Offen: kein Weg, kein Strom, die Lampe bleibt dunkel. Geschlossen: Der Kreis ist komplett und die Lampe leuchtet.', 'Die wandernden Punkte zeigen den Strom. Sieh zu, wie sie starten und stoppen.'] },
    c: { parts: [['B', 'battery', -8, 0, 1, { V: 6 }], ['S', 'switch', -2, -5, 0], ['L', 'bulb', 6, 0, 1]], wires: [['B.+', 'S.1', 'red'], ['S.2', 'L.1', 'red'], ['L.2', 'B.−', 'black']] },
    tasks: [{ t: T('Tap the switch to close it — the lamp lights up.', 'Tippe auf den Schalter, um ihn zu schließen – die Lampe leuchtet.'), ok: function (a) { return a.lit('L'); } },
      { t: T('Open the switch again.', 'Öffne den Schalter wieder.'), ok: function (a) { seen(a, 'on', a.lit('L')); return a.memo.on && a.on && !a.prop('S', 'on'); } }],
    m: { en: ['Closed circuit → current flows', 'Open circuit → current = 0 A'], de: ['Geschlossener Kreis → Strom fließt', 'Offener Kreis → Strom = 0 A'] },
    q: q(T('Why is the lamp dark when the switch is open?', 'Warum ist die Lampe bei offenem Schalter dunkel?'), [T('The battery is empty', 'Die Batterie ist leer'), T('The path is broken, so no current can flow', 'Der Weg ist unterbrochen, also kann kein Strom fließen'), T('The lamp is too far away', 'Die Lampe ist zu weit weg')], 1) });

  les({ id: 'b2', track: 'basics', t: T('Voltage, current, resistance', 'Spannung, Strom, Widerstand'),
    b: { en: ['Three words you will use all the time:', '**Voltage (V, volts)** is the push from the battery. **Current (I, amperes)** is how much charge flows per second. **Resistance (R, ohms Ω)** is how hard the parts make it for current to flow.', 'Think of water: voltage is the pressure, current is the flow, resistance is a narrow pipe. More push → more flow. Narrower pipe → less flow.'],
      de: ['Drei Begriffe, die du ständig brauchst:', '**Spannung (U, Volt)** ist der Druck der Batterie. **Strom (I, Ampere)** ist, wie viel Ladung pro Sekunde fließt. **Widerstand (R, Ohm Ω)** gibt an, wie schwer es Bauteile dem Strom machen.', 'Denk an Wasser: Spannung ist der Druck, Strom ist die Durchflussmenge, Widerstand ist ein enges Rohr. Mehr Druck → mehr Fluss. Engeres Rohr → weniger Fluss.'] },
    c: { parts: [['B', 'battery', -8, 0, 1, { V: 6 }], ['A', 'ammeter', -1, -8, 2], ['R', 'resistor', 6, 0, 1, { R: 100 }], ['V', 'voltmeter', 12, 0, 1]], wires: [['B.+', 'A.+', 'red'], ['A.−', 'R.1', 'red'], ['R.2', 'B.−', 'black'], ['V.+', 'R.1', 'yellow'], ['V.−', 'R.2', 'black']] },
    tasks: [{ t: T('Tap the battery and raise the voltage to **12 V**. Watch the current.', 'Tippe die Batterie an und erhöhe die Spannung auf **12 V**. Beobachte den Strom.'), ok: function (a) { return +a.prop('B', 'V') >= 12; } },
      { t: T('Make the resistor bigger (e.g. **1k**) — the current drops.', 'Mach den Widerstand größer (z. B. **1k**) – der Strom sinkt.'), ok: function (a) { return +a.prop('R', 'R') >= 500; } }],
    m: { en: ['I = V / R', '6 V / 100 Ω = 0.06 A = 60 mA'], de: ['I = U / R', '6 V / 100 Ω = 0,06 A = 60 mA'] },
    q: q(T('What happens to the current if you double the voltage?', 'Was passiert mit dem Strom, wenn du die Spannung verdoppelst?'), [T('It doubles', 'Er verdoppelt sich'), T('It halves', 'Er halbiert sich'), T('It stays the same', 'Er bleibt gleich')], 0) });

  les({ id: 'b3', track: 'basics', t: T('Bulbs in series', 'Lampen in Reihe'),
    b: { en: ['In a **series** circuit the parts sit one after another, like beads on a string. The same current flows through all of them.', 'The battery voltage is **shared** between the lamps, so two lamps in series each get half — they glow dimmer.', 'If one lamp is removed or broken, the whole chain stops.'],
      de: ['In einer **Reihenschaltung** liegen die Bauteile hintereinander wie Perlen auf einer Schnur. Durch alle fließt derselbe Strom.', 'Die Batteriespannung wird **aufgeteilt**: Zwei Lampen in Reihe bekommen je die Hälfte – sie leuchten schwächer.', 'Fällt eine Lampe aus, ist die ganze Kette unterbrochen.'] },
    c: { parts: [['B', 'battery', -8, 0, 1, { V: 6 }], ['S', 'switch', -3, -5, 0, { on: true }], ['L1', 'bulb', 4, -5, 0], ['L2', 'bulb', 8, 1, 1]], wires: [['B.+', 'S.1', 'red'], ['S.2', 'L1.1', 'red'], ['L1.2', 'L2.1', 'yellow'], ['L2.2', 'B.−', 'black']] },
    tasks: [{ t: T('Both lamps glow, but dimly. Raise the battery to **12 V** so they shine fully.', 'Beide Lampen glimmen nur. Erhöhe die Batterie auf **12 V**, damit sie hell leuchten.'), ok: function (a) { return (a.st('L1').glow || 0) > 0.85 && (a.st('L2').glow || 0) > 0.85; } },
      { t: T('Open the switch: both go out together.', 'Öffne den Schalter: Beide gehen gemeinsam aus.'), ok: function (a) { seen(a, 'x', a.lit('L1')); return a.memo.x && !a.prop('S', 'on'); } }],
    m: { en: ['V_total = V1 + V2', 'R_total = R1 + R2', 'Same current I everywhere'], de: ['U_gesamt = U1 + U2', 'R_gesamt = R1 + R2', 'Überall derselbe Strom I'] },
    q: q(T('Two equal lamps in series on 6 V. What voltage does each lamp get?', 'Zwei gleiche Lampen in Reihe an 6 V. Welche Spannung bekommt jede?'), [T('6 V', '6 V'), T('3 V', '3 V'), T('12 V', '12 V')], 1) });

  les({ id: 'b4', track: 'basics', t: T('Bulbs in parallel', 'Lampen parallel'),
    b: { en: ['In a **parallel** circuit each lamp has its own path back to the battery. Every lamp gets the **full** battery voltage, so each shines brightly.', 'The currents add up: the battery has to deliver the current for all lamps together.', 'This is how the lights in your home are wired — switching one off doesn’t turn off the others.'],
      de: ['In einer **Parallelschaltung** hat jede Lampe ihren eigenen Weg zur Batterie. Jede bekommt die **volle** Spannung und leuchtet hell.', 'Die Ströme addieren sich: Die Batterie muss den Strom für alle Lampen zusammen liefern.', 'So sind die Lampen in deiner Wohnung verdrahtet – schaltest du eine aus, bleiben die anderen an.'] },
    c: { parts: [['B', 'battery', -10, 0, 1, { V: 6 }], ['S1', 'switch', -3, -6, 0, { on: true }], ['S2', 'switch', -3, 0, 0, { on: true }], ['L1', 'bulb', 5, -6, 0], ['L2', 'bulb', 5, 0, 0], ['A', 'ammeter', 0, 8, 0]],
      wires: [['B.+', 'S1.1', 'red'], ['B.+', 'S2.1', 'red'], ['S1.2', 'L1.1', 'red'], ['S2.2', 'L2.1', 'red'], ['L1.2', 'L2.2', 'black'], ['L2.2', 'A.+', 'black'], ['A.−', 'B.−', 'black']] },
    tasks: [{ t: T('Switch off one lamp — the other keeps shining.', 'Schalte eine Lampe aus – die andere leuchtet weiter.'), ok: function (a) { return (a.lit('L1') && !a.lit('L2')) || (!a.lit('L1') && a.lit('L2')); } },
      { t: T('Turn both on again and compare the ammeter: about **twice** the current.', 'Schalte beide wieder ein und vergleiche: etwa **doppelter** Strom.'), ok: function (a) { seen(a, 'one', a.lit('L1') !== a.lit('L2')); return a.memo.one && a.lit('L1') && a.lit('L2') && a.I('A') > 0.15; } }],
    m: { en: ['V is the same on every branch', 'I_total = I1 + I2', '1/R_total = 1/R1 + 1/R2'], de: ['U ist in jedem Zweig gleich', 'I_gesamt = I1 + I2', '1/R_gesamt = 1/R1 + 1/R2'] },
    q: q(T('You add a third lamp in parallel. What happens to the battery current?', 'Du fügst eine dritte Lampe parallel hinzu. Was passiert mit dem Batteriestrom?'), [T('It gets smaller', 'Er wird kleiner'), T('It stays the same', 'Er bleibt gleich'), T('It gets bigger', 'Er wird größer')], 2) });

  les({ id: 'b5', track: 'basics', t: T('Batteries in series and parallel', 'Batterien in Reihe und parallel'),
    b: { en: ['A single cell gives 1.5 V. Put cells **in series** (+ to −) and their voltages add: four cells make 6 V.', 'Cells **in parallel** keep the same voltage but can deliver current for longer.', 'Here a 6 V lamp is powered by AA cells. With only two cells it is dim — add the missing cells.'],
      de: ['Eine einzelne Zelle liefert 1,5 V. Schaltest du Zellen **in Reihe** (+ an −), addieren sich die Spannungen: Vier Zellen ergeben 6 V.', 'Zellen **parallel** behalten die Spannung, halten aber länger durch.', 'Hier wird eine 6-V-Lampe aus Mignonzellen versorgt. Mit nur zwei Zellen ist sie schwach – ergänze die fehlenden Zellen.'] },
    c: { parts: [['C1', 'cell', -8, -5, 0], ['C2', 'cell', -2, -5, 0], ['L', 'bulb', 7, 0, 1], ['V', 'voltmeter', -5, 4, 0]], wires: [['C1.−', 'C2.+', 'red'], ['C2.−', 'L.1', 'red'], ['L.2', 'C1.+', 'black'], ['V.+', 'C1.+', 'yellow'], ['V.−', 'C2.−', 'black']] },
    tasks: [{ t: T('Tap a cell and change its voltage so the total is **6 V** (e.g. set one cell to 4.5 V).', 'Ändere eine Zelle so, dass insgesamt **6 V** anliegen (z. B. eine Zelle auf 4,5 V).'), ok: function (a) { return Math.abs(a.val('V')) > 5.5; } },
      { t: T('The lamp now shines fully.', 'Die Lampe leuchtet jetzt voll.'), ok: function (a) { return (a.st('L').glow || 0) > 0.85; } }],
    m: { en: ['Series: V = V1 + V2 + …', '4 × 1.5 V = 6 V'], de: ['Reihe: U = U1 + U2 + …', '4 × 1,5 V = 6 V'] },
    q: q(T('How many 1.5 V cells in series make 9 V?', 'Wie viele 1,5-V-Zellen in Reihe ergeben 9 V?'), [T('3', '3'), T('6', '6'), T('9', '9')], 1) });

  les({ id: 'b6', track: 'basics', t: T('DC and AC', 'Gleich- und Wechselstrom'),
    b: { en: ['A battery gives **direct current (DC)**: the voltage always points the same way.', 'The socket in the wall gives **alternating current (AC)**: the voltage swings up and down, many times per second (50 or 60 Hz).', 'The **oscilloscope** draws voltage over time. Compare the flat DC line with the AC wave.'],
      de: ['Eine Batterie liefert **Gleichstrom (DC)**: Die Spannung zeigt immer in dieselbe Richtung.', 'Die Steckdose liefert **Wechselstrom (AC)**: Die Spannung schwingt viele Male pro Sekunde auf und ab (50 Hz).', 'Das **Oszilloskop** zeichnet die Spannung über der Zeit. Vergleiche die flache DC-Linie mit der AC-Welle.'] },
    c: { parts: [['G', 'acsrc', -8, 0, 1, { V: 5, f: 2 }], ['L', 'bulb', -1, 0, 1, { V: 5, P: 0.5 }], ['O', 'scope', 8, -1, 0, { tdiv: 0.1, vdiv: 2 }]], wires: [['G.0', 'L.1', 'red'], ['L.2', 'G.1', 'black'], ['O.IN', 'G.0', 'yellow'], ['O.GND', 'G.1', 'black']] },
    tasks: [{ t: T('Watch the scope: the voltage goes positive **and** negative.', 'Beobachte das Oszilloskop: Die Spannung wird positiv **und** negativ.'), ok: function (a) { return seen(a, 'n', a.V('G') < -3) && seen(a, 'p', a.V('G') > 3); } },
      { t: T('Change the frequency to **10 Hz** — the wave gets squeezed.', 'Stelle die Frequenz auf **10 Hz** – die Welle wird gestaucht.'), ok: function (a) { return +a.prop('G', 'f') >= 10; } }],
    m: { en: ['f = 1 / T', 'f = 50 Hz → T = 20 ms', 'V_rms = V_peak / √2'], de: ['f = 1 / T', 'f = 50 Hz → T = 20 ms', 'U_eff = U_Spitze / √2'] },
    q: q(T('Which source gives direct current (DC)?', 'Welche Quelle liefert Gleichstrom?'), [T('A wall socket', 'Die Steckdose'), T('A battery', 'Eine Batterie'), T('Both', 'Beide')], 1) });

  les({ id: 'b7', track: 'basics', t: T('Short circuits and fuses', 'Kurzschluss und Sicherung'),
    b: { en: ['A **short circuit** is a path with almost no resistance. A huge current flows, wires get hot and batteries can be damaged.', 'A **fuse** is a thin wire that melts when the current is too high, opening the circuit before anything worse happens.', 'Close the “short” switch and watch the fuse do its job. Afterwards tap the fuse and press **Repair**.'],
      de: ['Ein **Kurzschluss** ist ein Weg fast ohne Widerstand. Es fließt ein riesiger Strom, Kabel werden heiß, Batterien können Schaden nehmen.', 'Eine **Sicherung** ist ein dünner Draht, der bei zu viel Strom schmilzt und den Kreis öffnet, bevor Schlimmeres passiert.', 'Schließe den „Kurzschluss“-Schalter und sieh der Sicherung zu. Danach tippe sie an und wähle **Reparieren**.'] },
    c: { parts: [['B', 'battery', -10, 0, 1, { V: 9 }], ['F', 'fuse', -4, -6, 0, { I: 0.5 }], ['L', 'bulb', 6, 0, 1, { V: 9, P: 1 }], ['S', 'switch', 0, 0, 1, {}, 'short']], wires: [['B.+', 'F.1', 'red'], ['F.2', 'L.1', 'red'], ['L.2', 'B.−', 'black'], ['S.1', 'F.2', 'yellow'], ['S.2', 'B.−', 'black']] },
    tasks: [{ t: T('Close the switch named **short**. The fuse blows.', 'Schließe den Schalter **short**. Die Sicherung brennt durch.'), ok: function (a) { return !!a.st('F').blown; } },
      { t: T('Open the switch, then tap the fuse and choose **Repair** — the lamp is back.', 'Öffne den Schalter, tippe die Sicherung an und wähle **Reparieren** – die Lampe leuchtet wieder.'), ok: function (a) { seen(a, 'bl', a.st('F').blown); return a.memo.bl && !a.st('F').blown && a.lit('L'); } }],
    m: { en: ['I = V / R → small R gives huge I', '9 V / 0.05 Ω = 180 A (!)'], de: ['I = U / R → kleines R ergibt riesiges I', '9 V / 0,05 Ω = 180 A (!)'] },
    q: q(T('What does a fuse do?', 'Was macht eine Sicherung?'), [T('Makes the lamp brighter', 'Macht die Lampe heller'), T('Breaks the circuit when the current is too high', 'Unterbricht den Kreis bei zu viel Strom'), T('Stores energy', 'Speichert Energie')], 1) });

  les({ id: 'b8', track: 'basics', t: T('Using a multimeter', 'Messen mit dem Multimeter'),
    b: { en: ['A **voltmeter** measures the voltage *across* a part, so it connects **in parallel** — one probe on each side.', 'An **ammeter** measures the current *through* a part, so the current must go through it: it connects **in series**, inside the loop.', 'Add a voltmeter across the lamp: drag from its + pin to one lamp pin and from − to the other.'],
      de: ['Ein **Spannungsmesser** misst die Spannung *über* einem Bauteil, er wird also **parallel** angeschlossen – je eine Messspitze an jeder Seite.', 'Ein **Strommesser** misst den Strom *durch* ein Bauteil, der Strom muss durch ihn fließen: Er wird **in Reihe** in den Kreis geschaltet.', 'Schließe einen Spannungsmesser an die Lampe an: Ziehe von seinem +-Anschluss zu einem Lampenanschluss und von − zum anderen.'] },
    c: { parts: [['B', 'battery', -8, 0, 1, { V: 6 }], ['A', 'ammeter', -1, -8, 2], ['L', 'bulb', 6, 0, 1], ['V', 'voltmeter', 13, 0, 1]], wires: [['B.+', 'A.+', 'red'], ['A.−', 'L.1', 'red'], ['L.2', 'B.−', 'black']] },
    tasks: [{ t: T('Wire the voltmeter across the lamp so it reads about **6 V**.', 'Verdrahte den Spannungsmesser über der Lampe, sodass er etwa **6 V** anzeigt.'), ok: function (a) { return Math.abs(a.val('V')) > 4; } },
      { t: T('Read the ammeter: how many mA flow?', 'Lies den Strommesser ab: Wie viele mA fließen?'), ok: function (a) { return a.I('A') > 0.05; } }],
    m: { en: ['P = V × I', '6 V × 0.083 A ≈ 0.5 W'], de: ['P = U × I', '6 V × 0,083 A ≈ 0,5 W'] },
    q: q(T('How do you connect an ammeter?', 'Wie schließt man einen Strommesser an?'), [T('In series, inside the loop', 'In Reihe, im Stromkreis'), T('In parallel, across the part', 'Parallel, über dem Bauteil'), T('Only to ground', 'Nur an Masse')], 0) });

  les({ id: 'b9', track: 'basics', t: T('Kirchhoff’s laws', 'Kirchhoffsche Regeln'),
    b: { en: ['**Current law:** all current flowing into a junction flows out again. Nothing gets lost.', '**Voltage law:** around any closed loop, the voltage rises (batteries) equal the voltage drops (parts).', 'Check it here: the two branch currents add up to the total, and the two voltages in the series branch add up to the battery voltage.'],
      de: ['**Knotenregel:** Aller Strom, der in einen Knoten fließt, fließt auch wieder hinaus. Nichts geht verloren.', '**Maschenregel:** In jeder geschlossenen Masche sind die Spannungsquellen gleich der Summe der Spannungsabfälle.', 'Prüfe es hier: Die beiden Zweigströme ergeben zusammen den Gesamtstrom, die zwei Spannungen im Reihenzweig ergeben die Batteriespannung.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 9 }], ['A', 'ammeter', -6, -8, 2], ['R1', 'resistor', 2, -6, 0, { R: 1000 }], ['R2', 'resistor', 8, -6, 0, { R: 2000 }], ['R3', 'resistor', 4, 2, 0, { R: 1000 }], ['V1', 'voltmeter', 2, -12, 2], ['V2', 'voltmeter', 8, -12, 2]],
      wires: [['B.+', 'A.+', 'red'], ['A.−', 'R1.1', 'red'], ['R1.2', 'R2.1', 'red'], ['R2.2', 'B.−', 'black'], ['A.−', 'R3.1', 'red'], ['R3.2', 'R2.2', 'black'], ['V1.+', 'R1.1', 'yellow'], ['V1.−', 'R1.2', 'yellow'], ['V2.+', 'R2.1', 'yellow'], ['V2.−', 'R2.2', 'yellow']] },
    tasks: [{ t: T('Change **R2** to 8k: V1 + V2 still equals 9 V.', 'Ändere **R2** auf 8k: V1 + V2 ergibt immer noch 9 V.'), ok: function (a) { return +a.prop('R2', 'R') >= 7000 && near(a.val('V1') + a.val('V2'), 9, 0.3); } },
      { t: T('Change **R3** to 470 Ω and watch the total current grow.', 'Ändere **R3** auf 470 Ω und sieh, wie der Gesamtstrom wächst.'), ok: function (a) { return +a.prop('R3', 'R') < 600; } }],
    m: { en: ['Σ I_in = Σ I_out', 'Σ V around a loop = 0', 'V1 + V2 = 9 V'], de: ['Σ I_rein = Σ I_raus', 'Σ U in einer Masche = 0', 'U1 + U2 = 9 V'] },
    q: q(T('3 mA flow into a junction, 1 mA leaves on one wire. How much leaves on the other?', '3 mA fließen in einen Knoten, 1 mA verlässt ihn über ein Kabel. Wie viel über das andere?'), [T('1 mA', '1 mA'), T('2 mA', '2 mA'), T('4 mA', '4 mA')], 1) });

  /* ====================== RESISTORS ====================== */
  les({ id: 'r1', track: 'resistors', t: T('Ohm’s law', 'Ohmsches Gesetz'),
    b: { en: ['A resistor limits current. **Ohm’s law** connects the three quantities: **V = I × R**.', 'Know two, you can find the third: I = V / R and R = V / I.', 'Try different resistor values and battery voltages; the ammeter always agrees with the formula.'],
      de: ['Ein Widerstand begrenzt den Strom. Das **Ohmsche Gesetz** verbindet die drei Größen: **U = R × I**.', 'Kennst du zwei, findest du die dritte: I = U / R und R = U / I.', 'Probiere verschiedene Widerstände und Spannungen aus; der Strommesser stimmt immer mit der Formel überein.'] },
    c: { parts: [['B', 'psu', -8, 0, 0, { V: 5 }], ['A', 'ammeter', 0, -7, 2], ['R', 'resistor', 7, 0, 1, { R: 1000 }]], wires: [['B.+', 'A.+', 'red'], ['A.−', 'R.1', 'red'], ['R.2', 'B.−', 'black']] },
    tasks: [{ t: T('Set the supply to **10 V**. The current should be 10 mA.', 'Stelle das Netzteil auf **10 V**. Der Strom sollte 10 mA sein.'), ok: function (a) { return near(a.I('A'), 0.01, 0.0008) && +a.prop('R', 'R') === 1000; } },
      { t: T('Choose a resistor so that exactly **2 mA** flow at 10 V.', 'Wähle einen Widerstand, sodass bei 10 V genau **2 mA** fließen.'), ok: function (a) { return near(a.I('A'), 0.002, 0.0002) && near(+a.prop('B', 'V'), 10, 0.01); } }],
    m: { en: ['V = I × R', 'I = 10 V / 1 kΩ = 10 mA', 'R = 10 V / 2 mA = 5 kΩ'], de: ['U = R × I', 'I = 10 V / 1 kΩ = 10 mA', 'R = 10 V / 2 mA = 5 kΩ'] },
    q: q(T('12 V across 4 kΩ. What is the current?', '12 V an 4 kΩ. Wie groß ist der Strom?'), [T('48 mA', '48 mA'), T('3 mA', '3 mA'), T('0.3 mA', '0,3 mA')], 1) });

  les({ id: 'r2', track: 'resistors', t: T('The colour code', 'Der Farbcode'),
    b: { en: ['Real resistors are tiny, so their value is painted on as coloured **bands**: first digit, second digit, multiplier (number of zeros), tolerance.', 'Black 0, brown 1, red 2, orange 3, yellow 4, green 5, blue 6, violet 7, grey 8, white 9.', 'Switch to the **Real** look and watch the bands change as you change the value.'],
      de: ['Echte Widerstände sind winzig, deshalb steht ihr Wert als farbige **Ringe** darauf: erste Ziffer, zweite Ziffer, Multiplikator (Anzahl Nullen), Toleranz.', 'Schwarz 0, braun 1, rot 2, orange 3, gelb 4, grün 5, blau 6, violett 7, grau 8, weiß 9.', 'Wechsle zur Ansicht **Echt** und beobachte, wie sich die Ringe ändern, wenn du den Wert änderst.'] },
    c: { parts: [['R1', 'resistor', -6, -3, 0, { R: 220 }], ['R2', 'resistor', 0, -3, 0, { R: 4700 }], ['R3', 'resistor', 6, -3, 0, { R: 100000 }], ['N', 'note', 0, 3, 0, { text: '220 Ω · 4.7 kΩ · 100 kΩ' }]], wires: [] },
    tasks: [{ t: T('Set **R1** to 330 Ω (orange-orange-brown).', 'Stelle **R1** auf 330 Ω (orange-orange-braun).'), ok: function (a) { return +a.prop('R1', 'R') === 330; } },
      { t: T('Set **R3** to 10 kΩ (brown-black-orange).', 'Stelle **R3** auf 10 kΩ (braun-schwarz-orange).'), ok: function (a) { return +a.prop('R3', 'R') === 10000; } }],
    m: { en: ['yellow-violet-red = 4, 7, ×100 = 4700 Ω', 'brown-black-yellow = 1, 0, ×10 000 = 100 kΩ'], de: ['gelb-violett-rot = 4, 7, ×100 = 4700 Ω', 'braun-schwarz-gelb = 1, 0, ×10 000 = 100 kΩ'] },
    q: q(T('Which value is red-red-red?', 'Welcher Wert ist rot-rot-rot?'), [T('222 Ω', '222 Ω'), T('2.2 kΩ', '2,2 kΩ'), T('22 kΩ', '22 kΩ')], 1) });

  les({ id: 'r3', track: 'resistors', t: T('Resistors in series', 'Widerstände in Reihe'),
    b: { en: ['Resistors in series simply add up: the current has to fight through each one in turn.', 'Use this to make values you don’t have: 1 kΩ + 2.2 kΩ = 3.2 kΩ.'], de: ['Widerstände in Reihe addieren sich einfach: Der Strom muss sich durch jeden einzelnen kämpfen.', 'So baust du Werte, die du nicht hast: 1 kΩ + 2,2 kΩ = 3,2 kΩ.'] },
    c: { parts: [['B', 'psu', -10, 0, 0, { V: 9 }], ['A', 'ammeter', -3, -7, 2], ['R1', 'resistor', 3, -5, 0, { R: 1000 }], ['R2', 'resistor', 8, 0, 1, { R: 2000 }]], wires: [['B.+', 'A.+', 'red'], ['A.−', 'R1.1', 'red'], ['R1.2', 'R2.1', 'red'], ['R2.2', 'B.−', 'black']] },
    tasks: [{ t: T('Change the resistors so the current is **1 mA** (total 9 kΩ).', 'Ändere die Widerstände so, dass **1 mA** fließt (gesamt 9 kΩ).'), ok: function (a) { return near(a.I('A'), 0.001, 0.00008); } }],
    m: { en: ['R = R1 + R2', '1 kΩ + 2 kΩ = 3 kΩ → I = 9 V / 3 kΩ = 3 mA'], de: ['R = R1 + R2', '1 kΩ + 2 kΩ = 3 kΩ → I = 9 V / 3 kΩ = 3 mA'] },
    q: q(T('Three 1 kΩ resistors in series give…', 'Drei 1-kΩ-Widerstände in Reihe ergeben…'), [T('333 Ω', '333 Ω'), T('1 kΩ', '1 kΩ'), T('3 kΩ', '3 kΩ')], 2) });

  les({ id: 'r4', track: 'resistors', t: T('Resistors in parallel', 'Widerstände parallel'),
    b: { en: ['Resistors in parallel give the current **more paths**, so the total resistance gets **smaller** than the smallest one.', 'Two equal resistors in parallel have half the value.'], de: ['Parallele Widerstände geben dem Strom **mehr Wege**, der Gesamtwiderstand wird **kleiner** als der kleinste.', 'Zwei gleiche Widerstände parallel haben den halben Wert.'] },
    c: { parts: [['B', 'psu', -10, 0, 0, { V: 10 }], ['A', 'ammeter', -3, -7, 2], ['R1', 'resistor', 4, -4, 1, { R: 1000 }], ['R2', 'resistor', 9, -4, 1, { R: 1000 }], ['S', 'switch', 9, 2, 1, { on: false }]],
      wires: [['B.+', 'A.+', 'red'], ['A.−', 'R1.1', 'red'], ['R1.1', 'R2.1', 'red'], ['R2.2', 'S.1', 'red'], ['R1.2', 'B.−', 'black'], ['S.2', 'B.−', 'black']] },
    tasks: [{ t: T('Close the switch to add R2 in parallel: the current doubles to **20 mA**.', 'Schließe den Schalter, um R2 parallel zu schalten: Der Strom verdoppelt sich auf **20 mA**.'), ok: function (a) { return a.prop('S', 'on') && a.I('A') > 0.018; } }],
    m: { en: ['1/R = 1/R1 + 1/R2', 'R = R1·R2 / (R1+R2) = 500 Ω'], de: ['1/R = 1/R1 + 1/R2', 'R = R1·R2 / (R1+R2) = 500 Ω'] },
    q: q(T('1 kΩ in parallel with 1 kΩ is…', '1 kΩ parallel zu 1 kΩ ergibt…'), [T('500 Ω', '500 Ω'), T('1 kΩ', '1 kΩ'), T('2 kΩ', '2 kΩ')], 0) });

  les({ id: 'r5', track: 'resistors', t: T('The voltage divider', 'Der Spannungsteiler'),
    b: { en: ['Two resistors in series split the voltage. The middle point sits at a fraction of the supply set by the **ratio** of the resistors.', 'Voltage dividers are everywhere: to read sensors, to set reference voltages, to scale signals down.'], de: ['Zwei Widerstände in Reihe teilen die Spannung. Der Mittelpunkt liegt bei einem Bruchteil der Versorgung, bestimmt durch das **Verhältnis** der Widerstände.', 'Spannungsteiler sind überall: zum Auslesen von Sensoren, für Referenzspannungen, zum Herunterteilen von Signalen.'] },
    c: { parts: [['B', 'psu', -8, 0, 0, { V: 9 }], ['R1', 'resistor', 3, -5, 1, { R: 10000 }], ['R2', 'resistor', 3, 3, 1, { R: 10000 }], ['V', 'voltmeter', 10, 3, 1]], wires: [['B.+', 'R1.1', 'red'], ['R1.2', 'R2.1', 'yellow'], ['R2.2', 'B.−', 'black'], ['V.+', 'R2.1', 'yellow'], ['V.−', 'R2.2', 'black']] },
    tasks: [{ t: T('Make the output exactly **3 V** (hint: R1 = 2 × R2).', 'Stelle den Ausgang auf genau **3 V** (Tipp: R1 = 2 × R2).'), ok: function (a) { return near(a.val('V'), 3, 0.05); } },
      { t: T('Now make it **6 V**.', 'Jetzt **6 V**.'), ok: function (a) { return near(a.val('V'), 6, 0.05); } }],
    m: { en: ['V_out = V_in × R2 / (R1 + R2)', '9 V × 10k / 20k = 4.5 V'], de: ['U_aus = U_ein × R2 / (R1 + R2)', '9 V × 10k / 20k = 4,5 V'] },
    q: q(T('R1 = R2. What is V_out with a 12 V supply?', 'R1 = R2. Wie groß ist U_aus bei 12 V?'), [T('12 V', '12 V'), T('6 V', '6 V'), T('3 V', '3 V')], 1) });

  les({ id: 'r6', track: 'resistors', t: T('The potentiometer', 'Das Potentiometer'),
    b: { en: ['A **potentiometer** is a voltage divider with a sliding contact, the **wiper (W)**. Turning the knob moves the wiper and changes the ratio.', 'It is a volume knob, a dimmer, a joystick axis…'], de: ['Ein **Potentiometer** ist ein Spannungsteiler mit Schleifer, dem **Abgriff (W)**. Drehen verschiebt den Schleifer und ändert das Verhältnis.', 'Es ist ein Lautstärkeregler, ein Dimmer, eine Joystick-Achse…'] },
    c: { parts: [['B', 'psu', -8, 0, 0, { V: 5 }], ['P', 'pot', 2, -4, 0, { pos: 50 }], ['V', 'voltmeter', 8, 4, 0]], wires: [['B.+', 'P.B', 'red'], ['P.A', 'B.−', 'black'], ['V.+', 'P.W', 'yellow'], ['V.−', 'B.−', 'black']] },
    tasks: [{ t: T('Turn the pot so the meter shows about **1 V**.', 'Drehe das Poti, bis etwa **1 V** angezeigt wird.'), ok: function (a) { return near(a.val('V'), 1, 0.15); } },
      { t: T('Turn it to about **4 V**.', 'Drehe es auf etwa **4 V**.'), ok: function (a) { return near(a.val('V'), 4, 0.15); } }],
    m: { en: ['V_W = V × position', '5 V × 20 % = 1 V'], de: ['U_W = U × Stellung', '5 V × 20 % = 1 V'] },
    q: q(T('What does the wiper of a potentiometer do?', 'Was macht der Schleifer eines Potis?'), [T('It changes the supply voltage', 'Er ändert die Versorgung'), T('It picks a point along the resistor', 'Er greift einen Punkt auf dem Widerstand ab'), T('It stores charge', 'Er speichert Ladung')], 1) });

  les({ id: 'r7', track: 'resistors', t: T('Light sensor (LDR)', 'Fotowiderstand (LDR)'),
    b: { en: ['An **LDR** changes its resistance with light: bright light → low resistance, darkness → high resistance.', 'In a divider it turns light into a voltage you can measure.'], de: ['Ein **LDR** ändert seinen Widerstand mit dem Licht: hell → kleiner Widerstand, dunkel → großer Widerstand.', 'Im Spannungsteiler wird Licht zu einer messbaren Spannung.'] },
    c: { parts: [['B', 'psu', -8, 0, 0, { V: 5 }], ['R', 'resistor', 3, -5, 1, { R: 10000 }], ['D', 'ldr', 3, 3, 1, { light: 50 }], ['V', 'voltmeter', 10, 3, 1]], wires: [['B.+', 'R.1', 'red'], ['R.2', 'D.1', 'yellow'], ['D.2', 'B.−', 'black'], ['V.+', 'D.1', 'yellow'], ['V.−', 'D.2', 'black']] },
    tasks: [{ t: T('Tap the LDR and make it **dark** (light 5 %). The voltage rises.', 'Tippe den LDR an und mach es **dunkel** (Licht 5 %). Die Spannung steigt.'), ok: function (a) { return +a.prop('D', 'light') <= 10 && a.val('V') > 3.5; } },
      { t: T('Make it **bright** (90 %). The voltage drops.', 'Mach es **hell** (90 %). Die Spannung sinkt.'), ok: function (a) { return +a.prop('D', 'light') >= 85 && a.val('V') < 1.5; } }],
    m: { en: ['V_out = 5 V × R_LDR / (10k + R_LDR)'], de: ['U_aus = 5 V × R_LDR / (10k + R_LDR)'] },
    q: q(T('In the dark, an LDR’s resistance is…', 'Im Dunkeln ist der Widerstand eines LDR…'), [T('high', 'hoch'), T('low', 'niedrig'), T('zero', 'null')], 0) });

  les({ id: 'r8', track: 'resistors', t: T('Thermistor (NTC)', 'Heißleiter (NTC)'),
    b: { en: ['An **NTC thermistor** gets *less* resistive as it gets warmer (Negative Temperature Coefficient).', 'At 25 °C this one has 10 kΩ. Heat it up and watch the divider voltage.'], de: ['Ein **NTC-Heißleiter** leitet besser, je wärmer er wird (negativer Temperaturkoeffizient).', 'Bei 25 °C hat dieser 10 kΩ. Erwärme ihn und beobachte die Teilerspannung.'] },
    c: { parts: [['B', 'psu', -8, 0, 0, { V: 5 }], ['R', 'resistor', 3, -5, 1, { R: 10000 }], ['N', 'ntc', 3, 3, 1, { T: 25 }], ['V', 'voltmeter', 10, 3, 1]], wires: [['B.+', 'R.1', 'red'], ['R.2', 'N.1', 'yellow'], ['N.2', 'B.−', 'black'], ['V.+', 'N.1', 'yellow'], ['V.−', 'N.2', 'black']] },
    tasks: [{ t: T('Heat the thermistor to **80 °C**.', 'Erwärme den Heißleiter auf **80 °C**.'), ok: function (a) { return +a.prop('N', 'T') >= 80; } },
      { t: T('Cool it to **0 °C**. Which way does the voltage go?', 'Kühle ihn auf **0 °C**. In welche Richtung geht die Spannung?'), ok: function (a) { return +a.prop('N', 'T') <= 0; } }],
    m: { en: ['R(T) = R25 × e^(B·(1/T − 1/298 K))', 'B ≈ 3950 K'], de: ['R(T) = R25 × e^(B·(1/T − 1/298 K))', 'B ≈ 3950 K'] },
    q: q(T('An NTC gets warmer. Its resistance…', 'Ein NTC wird wärmer. Sein Widerstand…'), [T('rises', 'steigt'), T('falls', 'sinkt'), T('stays the same', 'bleibt gleich')], 1) });

  les({ id: 'r9', track: 'resistors', t: T('Power and heat', 'Leistung und Wärme'),
    b: { en: ['Every resistor turns electrical energy into **heat**. The power is P = V × I = I² × R.', 'Resistors have a **power rating** (often 0.25 W). Go above it and they get too hot.'], de: ['Jeder Widerstand wandelt elektrische Energie in **Wärme** um. Die Leistung ist P = U × I = I² × R.', 'Widerstände haben eine **Belastbarkeit** (oft 0,25 W). Darüber werden sie zu heiß.'] },
    c: { parts: [['B', 'psu', -8, 0, 0, { V: 5 }], ['R', 'resistor', 5, 0, 1, { R: 100, P: 0.25 }], ['A', 'ammeter', -1, -7, 2]], wires: [['B.+', 'A.+', 'red'], ['A.−', 'R.1', 'red'], ['R.2', 'B.−', 'black']] },
    tasks: [{ t: T('Raise the supply until the resistor is overloaded (> 0.25 W) — it starts to glow.', 'Erhöhe die Spannung, bis der Widerstand überlastet ist (> 0,25 W) – er beginnt zu glühen.'), ok: function (a) { var i = a.I('A'); return i * i * +a.prop('R', 'R') > 0.25; } },
      { t: T('Fix it: choose a **1 W** resistor.', 'Repariere es: Wähle einen **1-W**-Widerstand.'), ok: function (a) { var i = a.I('A'); return +a.prop('R', 'P') >= 1 && i * i * +a.prop('R', 'R') <= +a.prop('R', 'P'); } }],
    m: { en: ['P = V × I = V² / R', '5 V² / 100 Ω = 0.25 W', '10 V² / 100 Ω = 1 W'], de: ['P = U × I = U² / R', '5 V² / 100 Ω = 0,25 W', '10 V² / 100 Ω = 1 W'] },
    q: q(T('Double the voltage on a resistor. The power becomes…', 'Doppelte Spannung an einem Widerstand. Die Leistung wird…'), [T('2×', '2×'), T('4×', '4×'), T('the same', 'gleich')], 1) });

  /* ====================== DIODES & LEDs ====================== */
  les({ id: 'l1', track: 'leds', t: T('The diode: a one-way street', 'Die Diode: eine Einbahnstraße'),
    b: { en: ['A **diode** lets current flow only one way: from **anode (A)** to **cathode (K)** — the side with the stripe.', 'In the forward direction it drops about 0.7 V. Backwards it blocks.', 'Both branches here are the same, except the lower diode is turned around.'], de: ['Eine **Diode** lässt Strom nur in eine Richtung durch: von der **Anode (A)** zur **Kathode (K)** – der Seite mit dem Ring.', 'In Durchlassrichtung fallen etwa 0,7 V ab. Rückwärts sperrt sie.', 'Beide Zweige hier sind gleich, nur die untere Diode ist umgedreht.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 6 }], ['S1', 'switch', -5, -5, 0], ['D1', 'diode', 1, -5, 0, {}, 'forward'], ['L1', 'bulb', 8, -5, 0], ['S2', 'switch', -5, 4, 0], ['D2', 'diode', 1, 4, 2, {}, 'reverse'], ['L2', 'bulb', 8, 4, 0]],
      wires: [['B.+', 'S1.1', 'red'], ['B.+', 'S2.1', 'red'], ['S1.2', 'D1.A', 'red'], ['D1.K', 'L1.1', 'red'], ['S2.2', 'D2.K', 'red'], ['D2.A', 'L2.1', 'red'], ['L1.2', 'B.−', 'black'], ['L2.2', 'B.−', 'black']] },
    tasks: [{ t: T('Close the upper switch: current flows through the **forward** diode.', 'Schließe den oberen Schalter: Strom fließt durch die Diode in **Durchlassrichtung**.'), ok: function (a) { return a.lit('L1'); } },
      { t: T('Close the lower switch: the **reversed** diode blocks.', 'Schließe den unteren Schalter: Die **umgedrehte** Diode sperrt.'), ok: function (a) { return a.prop('S2', 'on') && a.on && !a.lit('L2'); } }],
    m: { en: ['Silicon diode: V_F ≈ 0.7 V', 'V_lamp = 6 V − 0.7 V = 5.3 V'], de: ['Siliziumdiode: U_F ≈ 0,7 V', 'U_Lampe = 6 V − 0,7 V = 5,3 V'] },
    q: q(T('Which side of a diode has the stripe?', 'Welche Seite der Diode hat den Ring?'), [T('Anode', 'Anode'), T('Cathode', 'Kathode'), T('Neither', 'Keine')], 1) });

  les({ id: 'l2', track: 'leds', t: T('An LED needs a resistor', 'Eine LED braucht einen Vorwiderstand'),
    b: { en: ['An **LED** is a diode that glows. It needs about 2 V and around **10–20 mA**.', 'Connected straight to a battery it would take far too much current and burn out. A **series resistor** limits the current.', 'This LED has no resistor yet. Add one!'], de: ['Eine **LED** ist eine leuchtende Diode. Sie braucht etwa 2 V und rund **10–20 mA**.', 'Direkt an einer Batterie würde sie viel zu viel Strom ziehen und durchbrennen. Ein **Vorwiderstand** begrenzt den Strom.', 'Diese LED hat noch keinen Widerstand. Füge einen hinzu!'] },
    c: { parts: [['B', 'battery', -8, 0, 1, { V: 9 }], ['S', 'switch', -2, -6, 0], ['R', 'resistor', 5, -6, 0, { R: 10 }], ['D', 'led', 8, 0, 1, { color: 'red' }]], wires: [['B.+', 'S.1', 'red'], ['S.2', 'R.1', 'red'], ['R.2', 'D.A', 'red'], ['D.K', 'B.−', 'black']] },
    tasks: [{ t: T('Close the switch… the 10 Ω resistor is far too small: the LED burns out.', 'Schließe den Schalter… 10 Ω sind viel zu klein: Die LED brennt durch.'), ok: function (a) { return !!a.st('D').burnt; } },
      { t: T('Set the resistor to **470 Ω**, then tap the LED and press **Repair**.', 'Stelle den Widerstand auf **470 Ω**, tippe dann die LED an und wähle **Reparieren**.'), ok: function (a) { return +a.prop('R', 'R') >= 330 && a.lit('D'); } }],
    m: { en: ['R = (V_supply − V_LED) / I', '(9 V − 2 V) / 0.015 A ≈ 470 Ω'], de: ['R = (U_Versorgung − U_LED) / I', '(9 V − 2 V) / 0,015 A ≈ 470 Ω'] },
    q: q(T('5 V supply, red LED (2 V), 10 mA wanted. Which resistor?', '5 V, rote LED (2 V), 10 mA gewünscht. Welcher Widerstand?'), [T('30 Ω', '30 Ω'), T('300 Ω', '300 Ω'), T('3 kΩ', '3 kΩ')], 1) });

  les({ id: 'l3', track: 'leds', t: T('LED colours', 'LED-Farben'),
    b: { en: ['Different colours need different voltages: red ≈ 1.8 V, green ≈ 2.1 V, blue and white ≈ 3 V.', 'With the same resistor, a blue LED gets less current than a red one.'], de: ['Verschiedene Farben brauchen verschiedene Spannungen: rot ≈ 1,8 V, grün ≈ 2,1 V, blau und weiß ≈ 3 V.', 'Mit demselben Widerstand bekommt eine blaue LED weniger Strom als eine rote.'] },
    c: { parts: [['B', 'battery', -10, 0, 1, { V: 5 }], ['R1', 'resistor', -3, -6, 0, { R: 220 }], ['R2', 'resistor', -3, 0, 0, { R: 220 }], ['R3', 'resistor', -3, 6, 0, { R: 220 }], ['D1', 'led', 4, -6, 0, { color: 'red' }], ['D2', 'led', 4, 0, 0, { color: 'green' }], ['D3', 'led', 4, 6, 0, { color: 'blue' }]],
      wires: [['B.+', 'R1.1', 'red'], ['B.+', 'R2.1', 'red'], ['B.+', 'R3.1', 'red'], ['R1.2', 'D1.A'], ['R2.2', 'D2.A'], ['R3.2', 'D3.A'], ['D1.K', 'D2.K', 'black'], ['D2.K', 'D3.K', 'black'], ['D3.K', 'B.−', 'black']] },
    tasks: [{ t: T('Tap each LED and compare the current (I).', 'Tippe jede LED an und vergleiche den Strom (I).'), ok: function (a) { return a.lit('D1') && a.lit('D3'); } },
      { t: T('Change one LED to **white**.', 'Ändere eine LED auf **weiß**.'), ok: function (a) { return ['D1', 'D2', 'D3'].some(function (d) { return a.prop(d, 'color') === 'white'; }); } }],
    m: { en: ['I_red = (5 − 1.8) / 220 ≈ 14.5 mA', 'I_blue = (5 − 3.0) / 220 ≈ 9 mA'], de: ['I_rot = (5 − 1,8) / 220 ≈ 14,5 mA', 'I_blau = (5 − 3,0) / 220 ≈ 9 mA'] },
    q: q(T('Which LED needs the highest voltage?', 'Welche LED braucht die höchste Spannung?'), [T('Red', 'Rot'), T('Green', 'Grün'), T('Blue', 'Blau')], 2) });

  les({ id: 'l4', track: 'leds', t: T('Mixing colours with an RGB LED', 'Farben mischen mit einer RGB-LED'),
    b: { en: ['An **RGB LED** has a red, a green and a blue LED in one case, sharing one cathode (K).', 'Mix them: red + green = yellow, all three = white. The pots set how bright each colour is.'], de: ['Eine **RGB-LED** enthält eine rote, grüne und blaue LED in einem Gehäuse mit gemeinsamer Kathode (K).', 'Misch sie: rot + grün = gelb, alle drei = weiß. Die Potis stellen die Helligkeit jeder Farbe ein.'] },
    c: { parts: [['B', 'psu', -14, 0, 0, { V: 5 }], ['P1', 'pot', -6, -8, 0, { R: 1000, pos: 80 }], ['P2', 'pot', -6, -2, 0, { R: 1000, pos: 0 }], ['P3', 'pot', -6, 4, 0, { R: 1000, pos: 0 }], ['R1', 'resistor', 1, -6, 0, { R: 47 }], ['R2', 'resistor', 1, 0, 0, { R: 47 }], ['R3', 'resistor', 1, 6, 0, { R: 47 }], ['D', 'rgbled', 9, 0, 0]],
      wires: [['B.+', 'P1.B', 'red'], ['B.+', 'P2.B', 'red'], ['B.+', 'P3.B', 'red'], ['P1.A', 'B.−', 'black'], ['P2.A', 'B.−', 'black'], ['P3.A', 'B.−', 'black'], ['P1.W', 'R1.1', 'red'], ['P2.W', 'R2.1', 'green'], ['P3.W', 'R3.1', 'blue'], ['R1.2', 'D.R', 'red'], ['R2.2', 'D.G', 'green'], ['R3.2', 'D.B', 'blue'], ['D.K', 'B.−', 'black']] },
    tasks: [{ t: T('Turn up red and green to make **yellow**.', 'Dreh Rot und Grün auf, um **Gelb** zu mischen.'), ok: function (a) { var c = a.st('D').rgb || [0, 0, 0]; return c[0] > 0.2 && c[1] > 0.2 && c[2] < 0.05; } },
      { t: T('Turn all three up for **white**.', 'Dreh alle drei auf für **Weiß**.'), ok: function (a) { var c = a.st('D').rgb || [0, 0, 0]; return c[0] > 0.2 && c[1] > 0.2 && c[2] > 0.2; } }],
    m: { en: ['red + green = yellow', 'red + blue = magenta', 'green + blue = cyan'], de: ['rot + grün = gelb', 'rot + blau = magenta', 'grün + blau = cyan'] },
    q: q(T('Which colours make white light?', 'Welche Farben ergeben weißes Licht?'), [T('Red + yellow', 'Rot + Gelb'), T('Red + green + blue', 'Rot + Grün + Blau'), T('Blue only', 'Nur Blau')], 1) });

  les({ id: 'l5', track: 'leds', t: T('Zener diode voltage regulator', 'Z-Diode als Spannungsregler'),
    b: { en: ['A **Zener diode** is used backwards. Above its Zener voltage it starts to conduct and holds the voltage steady.', 'With a resistor it makes a simple regulator: the input can change, the output stays near V_Z.'], de: ['Eine **Z-Diode** wird rückwärts betrieben. Ab ihrer Z-Spannung leitet sie und hält die Spannung konstant.', 'Mit einem Widerstand ergibt sie einen einfachen Regler: Der Eingang darf schwanken, der Ausgang bleibt bei U_Z.'] },
    c: { parts: [['B', 'psu', -10, 0, 0, { V: 9 }], ['R', 'resistor', -2, -5, 0, { R: 470 }], ['Z', 'zener', 3, 1, 3, { Vz: 5.1 }], ['V', 'voltmeter', 10, 1, 1]], wires: [['B.+', 'R.1', 'red'], ['R.2', 'Z.K', 'red'], ['Z.A', 'B.−', 'black'], ['V.+', 'Z.K', 'yellow'], ['V.−', 'Z.A', 'black']] },
    tasks: [{ t: T('Change the supply between **7 V** and **15 V**: the output stays near 5.1 V.', 'Ändere das Netzteil zwischen **7 V** und **15 V**: Der Ausgang bleibt bei etwa 5,1 V.'), ok: function (a) { return seen(a, 'lo', +a.prop('B', 'V') <= 7.5) && seen(a, 'hi', +a.prop('B', 'V') >= 14.5) && near(a.val('V'), 5.1, 0.4); } }],
    m: { en: ['V_out ≈ V_Z = 5.1 V', 'I_R = (V_in − V_Z) / R'], de: ['U_aus ≈ U_Z = 5,1 V', 'I_R = (U_ein − U_Z) / R'] },
    q: q(T('How is a Zener diode connected in a regulator?', 'Wie wird eine Z-Diode im Regler angeschlossen?'), [T('Forwards', 'In Durchlassrichtung'), T('Backwards (reverse)', 'In Sperrrichtung'), T('In series with the load', 'In Reihe zur Last')], 1) });

  les({ id: 'l6', track: 'leds', t: T('Rectifier: AC to DC', 'Gleichrichter: aus AC wird DC'),
    b: { en: ['A diode can turn AC into DC: it lets the positive half-waves through and blocks the negative ones. This is a **half-wave rectifier**.', 'The scope shows the bumps that are left — DC, but very bumpy.'], de: ['Eine Diode macht aus AC Gleichstrom: Sie lässt die positiven Halbwellen durch und sperrt die negativen. Das ist ein **Einweggleichrichter**.', 'Das Oszilloskop zeigt die übrigen Höcker – Gleichstrom, aber sehr holprig.'] },
    c: { parts: [['G', 'acsrc', -10, 0, 1, { V: 9, f: 2 }], ['D', 'diode', -3, -5, 0], ['R', 'resistor', 3, 0, 1, { R: 1000 }], ['O', 'scope', 11, -1, 0, { tdiv: 0.1, vdiv: 2 }]], wires: [['G.0', 'D.A', 'red'], ['D.K', 'R.1', 'red'], ['R.2', 'G.1', 'black'], ['O.IN', 'R.1', 'yellow'], ['O.GND', 'R.2', 'black']] },
    tasks: [{ t: T('Watch the scope: only positive bumps remain.', 'Beobachte das Oszilloskop: Nur positive Höcker bleiben.'), ok: function (a) { return a.t > 1.2; } },
      { t: T('Add a big **electrolytic capacitor** (e.g. 470µ) across the resistor to smooth it.', 'Schalte einen großen **Elko** (z. B. 470µ) parallel zum Widerstand, um zu glätten.'), ok: function (a) { return a.count('ecap') > 0 && a.t > 0.5; } }],
    m: { en: ['V_out,peak = V_peak − 0.7 V', 'Ripple ≈ I / (f × C)'], de: ['U_aus,Spitze = U_Spitze − 0,7 V', 'Brummen ≈ I / (f × C)'] },
    q: q(T('What does a half-wave rectifier remove?', 'Was entfernt ein Einweggleichrichter?'), [T('The negative half-waves', 'Die negativen Halbwellen'), T('The positive half-waves', 'Die positiven Halbwellen'), T('Nothing', 'Nichts')], 0) });

  les({ id: 'l7', track: 'leds', t: T('Bridge rectifier and smoothing', 'Brückengleichrichter und Glättung'),
    b: { en: ['Four diodes in a **bridge** use *both* half-waves: whichever way the AC points, the current through the load always goes the same way.', 'A capacitor then fills the gaps. This is the heart of every mains power supply.'], de: ['Vier Dioden als **Brücke** nutzen *beide* Halbwellen: Egal wie die Wechselspannung gerade zeigt, der Strom durch die Last fließt immer gleich herum.', 'Ein Kondensator füllt dann die Lücken. Das ist das Herz jedes Netzteils.'] },
    c: { parts: [['G', 'acsrc', -12, 0, 1, { V: 10, f: 2 }], ['D1', 'diode', -5, -4, 3], ['D2', 'diode', -1, -4, 3], ['D3', 'diode', -5, 4, 3], ['D4', 'diode', -1, 4, 3], ['C', 'ecap', 5, 0, 1, { C: 0.001 }], ['R', 'resistor', 9, 0, 1, { R: 1000 }], ['O', 'scope', 17, -1, 0, { tdiv: 0.1, vdiv: 2 }], ['S', 'switch', 5, -7, 0, { on: false }]],
      wires: [['G.0', 'D1.A'], ['G.0', 'D3.K'], ['G.1', 'D2.A'], ['G.1', 'D4.K'], ['D1.K', 'D2.K', 'red'], ['D3.A', 'D4.A', 'black'], ['D2.K', 'S.1', 'red'], ['S.2', 'C.+', 'red'], ['D2.K', 'R.1', 'red'], ['C.−', 'D4.A', 'black'], ['R.2', 'D4.A', 'black'], ['O.IN', 'R.1', 'yellow'], ['O.GND', 'R.2', 'black']] },
    tasks: [{ t: T('Watch the scope: a bump for **every** half-wave.', 'Beobachte das Oszilloskop: ein Höcker für **jede** Halbwelle.'), ok: function (a) { return a.t > 1.2; } },
      { t: T('Close the switch to add the capacitor — the output becomes almost flat.', 'Schließe den Schalter für den Kondensator – der Ausgang wird fast glatt.'), ok: function (a) { return a.prop('S', 'on') && a.t > 0.5; } }],
    m: { en: ['V_out ≈ V_peak − 2 × 0.7 V', 'Ripple ≈ I / (2 f C)'], de: ['U_aus ≈ U_Spitze − 2 × 0,7 V', 'Brummen ≈ I / (2 f C)'] },
    q: q(T('How many diodes does a bridge rectifier use?', 'Wie viele Dioden hat ein Brückengleichrichter?'), [T('1', '1'), T('2', '2'), T('4', '4')], 2) });

  /* ====================== CAPACITORS ====================== */
  les({ id: 'c1', track: 'caps', t: T('Charging a capacitor', 'Einen Kondensator laden'),
    b: { en: ['A **capacitor** stores charge on two plates. Through a resistor it charges up slowly: fast at first, then slower and slower.', 'The voltage follows a curve and gets close to the battery voltage after about 5 × R × C.'], de: ['Ein **Kondensator** speichert Ladung auf zwei Platten. Über einen Widerstand lädt er sich langsam auf: erst schnell, dann immer langsamer.', 'Die Spannung folgt einer Kurve und erreicht nach etwa 5 × R × C fast die Batteriespannung.'] },
    c: { parts: [['B', 'battery', -10, 0, 1, { V: 9 }], ['S', 'switch', -5, -6, 0], ['R', 'resistor', 1, -6, 0, { R: 10000 }], ['C', 'ecap', 6, 0, 3, { C: 0.0001 }], ['O', 'scope', 14, -1, 0, { tdiv: 0.5, vdiv: 2 }]], wires: [['B.+', 'S.1', 'red'], ['S.2', 'R.1', 'red'], ['R.2', 'C.+', 'red'], ['C.−', 'B.−', 'black'], ['O.IN', 'C.+', 'yellow'], ['O.GND', 'C.−', 'black']] },
    tasks: [{ t: T('Close the switch and watch the curve on the scope.', 'Schließe den Schalter und beobachte die Kurve.'), ok: function (a) { return a.V('C') > 5; } },
      { t: T('Wait until the capacitor is almost full (> 8.5 V).', 'Warte, bis der Kondensator fast voll ist (> 8,5 V).'), ok: function (a) { return a.V('C') > 8.5; } }],
    m: { en: ['τ = R × C = 10 kΩ × 100 µF = 1 s', 'V(t) = V × (1 − e^(−t/τ))', 'after 1 τ: 63 %'], de: ['τ = R × C = 10 kΩ × 100 µF = 1 s', 'U(t) = U × (1 − e^(−t/τ))', 'nach 1 τ: 63 %'] },
    q: q(T('After one time constant τ the capacitor is charged to…', 'Nach einer Zeitkonstante τ ist der Kondensator geladen auf…'), [T('37 %', '37 %'), T('63 %', '63 %'), T('100 %', '100 %')], 1) });

  les({ id: 'c2', track: 'caps', t: T('Discharging', 'Entladen'),
    b: { en: ['Flip the changeover switch: the charged capacitor now drives current through the LED by itself, until it is empty.', 'The bigger the capacitor, the longer the LED glows.'], de: ['Leg den Umschalter um: Der geladene Kondensator treibt jetzt allein Strom durch die LED, bis er leer ist.', 'Je größer der Kondensator, desto länger leuchtet die LED.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 9 }], ['R0', 'resistor', -6, -6, 0, { R: 100 }], ['S', 'spdt', 0, -6, 2, { up: false }], ['C', 'ecap', 0, 2, 1, { C: 0.001 }], ['R', 'resistor', 6, -5, 0, { R: 330 }], ['D', 'led', 10, 0, 1, { color: 'green' }]],
      wires: [['B.+', 'R0.1', 'red'], ['R0.2', 'S.B', 'red'], ['S.COM', 'C.+', 'red'], ['S.A', 'R.1', 'red'], ['R.2', 'D.A', 'red'], ['D.K', 'C.−', 'black'], ['C.−', 'B.−', 'black']] },
    tasks: [{ t: T('Flip the switch: the LED glows from the stored charge and fades out.', 'Leg den Schalter um: Die LED leuchtet aus der gespeicherten Ladung und verblasst.'), ok: function (a) { return seen(a, 'g', a.lit('D')) && !a.lit('D') && a.memo.g; } },
      { t: T('Use a **4700µ** capacitor and try again — it lasts longer.', 'Nimm einen **4700µ**-Kondensator und probier es erneut – es hält länger.'), ok: function (a) { return +a.prop('C', 'C') >= 0.0047 && a.lit('D'); } }],
    m: { en: ['V(t) = V₀ × e^(−t/τ)', 'Q = C × V = 1 mF × 9 V = 9 mC'], de: ['U(t) = U₀ × e^(−t/τ)', 'Q = C × U = 1 mF × 9 V = 9 mC'] },
    q: q(T('Doubling C makes the discharge…', 'Doppeltes C macht das Entladen…'), [T('twice as long', 'doppelt so lang'), T('half as long', 'halb so lang'), T('no different', 'gleich')], 0) });

  les({ id: 'c3', track: 'caps', t: T('The time constant', 'Die Zeitkonstante'),
    b: { en: ['A square wave keeps charging and discharging the capacitor. If **τ = R × C** is short compared with the wave, the capacitor follows it; if it is long, it only wiggles around the middle.', 'Change R and watch the shape on the scope.'], de: ['Eine Rechteckspannung lädt und entlädt den Kondensator ständig. Ist **τ = R × C** kurz gegenüber der Welle, folgt er ihr; ist τ lang, wackelt er nur um die Mitte.', 'Ändere R und beobachte die Form auf dem Oszilloskop.'] },
    c: { parts: [['G', 'siggen', -10, 0, 1, { V: 5, f: 2 }], ['R', 'resistor', -2, -5, 0, { R: 1000 }], ['C', 'ecap', 4, 1, 3, { C: 0.0001 }], ['O', 'scope', 12, 0, 0, { tdiv: 0.1, vdiv: 1 }]], wires: [['G.+', 'R.1', 'red'], ['R.2', 'C.+', 'red'], ['C.−', 'G.−', 'black'], ['O.IN', 'C.+', 'yellow'], ['O.GND', 'C.−', 'black']] },
    tasks: [{ t: T('Set R to **10k** — τ becomes 1 s and the wave gets flattened.', 'Stelle R auf **10k** – τ wird 1 s und die Welle flacht ab.'), ok: function (a) { return +a.prop('R', 'R') >= 10000; } },
      { t: T('Set R to **100 Ω** — now the capacitor follows the square wave closely.', 'Stelle R auf **100 Ω** – jetzt folgt der Kondensator der Rechteckwelle.'), ok: function (a) { return +a.prop('R', 'R') <= 100; } }],
    m: { en: ['τ = R × C', '1 kΩ × 100 µF = 0.1 s', 'Half period at 2 Hz = 0.25 s'], de: ['τ = R × C', '1 kΩ × 100 µF = 0,1 s', 'Halbe Periode bei 2 Hz = 0,25 s'] },
    q: q(T('R = 2 kΩ and C = 500 µF. What is τ?', 'R = 2 kΩ und C = 500 µF. Wie groß ist τ?'), [T('0.1 s', '0,1 s'), T('1 s', '1 s'), T('10 s', '10 s')], 1) });

  les({ id: 'c4', track: 'caps', t: T('Energy store', 'Energiespeicher'),
    b: { en: ['A big capacitor can keep a motor or lamp running for a moment after the power is cut — like a tiny rechargeable battery.', 'Open the switch to cut the battery and see how long the motor keeps going.'], de: ['Ein großer Kondensator kann einen Motor oder eine Lampe kurz weiterlaufen lassen, wenn die Versorgung weg ist – wie ein winziger Akku.', 'Öffne den Schalter, um die Batterie abzutrennen, und sieh, wie lange der Motor weiterläuft.'] },
    c: { parts: [['B', 'battery', -10, 0, 1, { V: 6 }], ['S', 'switch', -5, -6, 0, { on: true }], ['D', 'diode', 0, -6, 0, { model: '1N4001' }], ['C', 'ecap', 4, 0, 1, { C: 0.01 }], ['M', 'motor', 10, 0, 1]], wires: [['B.+', 'S.1', 'red'], ['S.2', 'D.A', 'red'], ['D.K', 'C.+', 'red'], ['D.K', 'M.1', 'red'], ['C.−', 'B.−', 'black'], ['M.2', 'B.−', 'black']] },
    tasks: [{ t: T('Open the switch: the motor keeps running on the capacitor for a while.', 'Öffne den Schalter: Der Motor läuft eine Weile vom Kondensator weiter.'), ok: function (a) { return !a.prop('S', 'on') && a.I('M') > 0.05; } }],
    m: { en: ['E = ½ × C × V²', '½ × 10 mF × (5.3 V)² ≈ 0.14 J'], de: ['E = ½ × C × U²', '½ × 10 mF × (5,3 V)² ≈ 0,14 J'] },
    q: q(T('Doubling the voltage on a capacitor stores… energy', 'Doppelte Spannung am Kondensator speichert … Energie'), [T('2× the', '2× so viel'), T('4× the', '4× so viel'), T('the same', 'gleich viel')], 1) });

  les({ id: 'c5', track: 'caps', t: T('Delay timer', 'Verzögerung'),
    b: { en: ['Combine an RC circuit with a transistor and you get a **delay**: after pressing the button, the LED stays on until the capacitor has drained through the resistor into the transistor base.', 'Bigger R or C → longer delay.'], de: ['Kombiniere ein RC-Glied mit einem Transistor und du erhältst eine **Verzögerung**: Nach dem Tastendruck bleibt die LED an, bis sich der Kondensator über den Widerstand in die Basis entladen hat.', 'Größeres R oder C → längere Verzögerung.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 9 }], ['K', 'button', -6, -7, 0], ['C', 'ecap', -2, 0, 1, { C: 0.0001 }], ['RB', 'resistor', 3, 0, 0, { R: 47000 }], ['Q', 'npn', 8, 0, 0], ['RC', 'resistor', 8, -8, 1, { R: 470 }], ['D', 'led', 13, -5, 1]],
      wires: [['B.+', 'K.1', 'red'], ['K.2', 'C.+', 'red'], ['C.+', 'RB.1', 'yellow'], ['RB.2', 'Q.B', 'yellow'], ['Q.E', 'B.−', 'black'], ['C.−', 'B.−', 'black'], ['B.+', 'RC.1', 'red'], ['RC.2', 'D.A', 'red'], ['D.K', 'Q.C', 'black']] },
    tasks: [{ t: T('Press the button briefly. The LED stays on for a few seconds.', 'Drücke kurz den Taster. Die LED bleibt einige Sekunden an.'), ok: function (a) { return !a.st('K').pressed && a.lit('D'); } },
      { t: T('Make the delay longer with a **470µ** capacitor.', 'Verlängere die Zeit mit einem **470µ**-Kondensator.'), ok: function (a) { return +a.prop('C', 'C') >= 0.00047; } }],
    m: { en: ['t ≈ R × C × ln(V/0.6 V)', '47 kΩ × 100 µF ≈ 4.7 s per τ'], de: ['t ≈ R × C × ln(U/0,6 V)', '47 kΩ × 100 µF ≈ 4,7 s pro τ'] },
    q: q(T('How do you make the delay shorter?', 'Wie wird die Verzögerung kürzer?'), [T('Smaller R or C', 'Kleineres R oder C'), T('Bigger R or C', 'Größeres R oder C'), T('A brighter LED', 'Hellere LED')], 0) });

  les({ id: 'c6', track: 'caps', t: T('Capacitors in series and parallel', 'Kondensatoren in Reihe und parallel'),
    b: { en: ['Capacitors combine the **opposite** way to resistors: in parallel their capacitances add, in series the total gets smaller.', 'Close the switch to put a second capacitor in parallel — charging gets twice as slow.'], de: ['Kondensatoren verhalten sich **umgekehrt** wie Widerstände: Parallel addieren sich die Kapazitäten, in Reihe wird die Summe kleiner.', 'Schließe den Schalter, um einen zweiten Kondensator parallel zu schalten – das Laden dauert doppelt so lang.'] },
    c: { parts: [['G', 'siggen', -10, 0, 1, { V: 5, f: 1 }], ['R', 'resistor', -3, -6, 0, { R: 2200 }], ['C1', 'ecap', 2, 0, 3, { C: 0.0001 }], ['S', 'switch', 6, -6, 0], ['C2', 'ecap', 9, 0, 3, { C: 0.0001 }], ['O', 'scope', 18, 0, 0, { tdiv: 0.1, vdiv: 1 }]],
      wires: [['G.+', 'R.1', 'red'], ['R.2', 'C1.+', 'red'], ['C1.+', 'S.1', 'red'], ['S.2', 'C2.+', 'red'], ['C1.−', 'G.−', 'black'], ['C2.−', 'G.−', 'black'], ['O.IN', 'C1.+', 'yellow'], ['O.GND', 'C1.−', 'black']] },
    tasks: [{ t: T('Close the switch and watch the curve get slower.', 'Schließe den Schalter und sieh, wie die Kurve langsamer wird.'), ok: function (a) { return a.prop('S', 'on'); } }],
    m: { en: ['Parallel: C = C1 + C2', 'Series: 1/C = 1/C1 + 1/C2'], de: ['Parallel: C = C1 + C2', 'Reihe: 1/C = 1/C1 + 1/C2'] },
    q: q(T('Two 100 µF in parallel are…', 'Zwei 100 µF parallel ergeben…'), [T('50 µF', '50 µF'), T('100 µF', '100 µF'), T('200 µF', '200 µF')], 2) });

  /* ====================== SWITCHES ====================== */
  les({ id: 's1', track: 'switches', t: T('Switch or push button?', 'Schalter oder Taster?'),
    b: { en: ['A **switch** stays where you put it. A **push button** only connects while you hold it down — like a doorbell.', 'Try both. Hold the button down with your finger or mouse.'], de: ['Ein **Schalter** bleibt, wo du ihn hinstellst. Ein **Taster** verbindet nur, solange du drückst – wie eine Türklingel.', 'Probiere beide aus. Halte den Taster mit Finger oder Maus gedrückt.'] },
    c: { parts: [['B', 'battery', -10, 0, 1, { V: 9 }], ['S', 'switch', -3, -6, 0], ['K', 'button', -3, 2, 0], ['R1', 'resistor', 3, -6, 0, { R: 470 }], ['R2', 'resistor', 3, 2, 0, { R: 470 }], ['D1', 'led', 9, -6, 0, { color: 'green' }], ['Z', 'buzzer', 9, 2, 0]],
      wires: [['B.+', 'S.1', 'red'], ['B.+', 'K.1', 'red'], ['S.2', 'R1.1'], ['K.2', 'Z.+'], ['R1.2', 'D1.A'], ['D1.K', 'B.−', 'black'], ['Z.−', 'B.−', 'black'], ['R2.1', 'K.2'], ['R2.2', 'Z.−']] },
    tasks: [{ t: T('Turn on the LED with the switch.', 'Schalte die LED mit dem Schalter ein.'), ok: function (a) { return a.lit('D1'); } },
      { t: T('Ring the buzzer with the push button.', 'Lass den Summer mit dem Taster piepen.'), ok: function (a) { return !!a.st('Z').on; } }],
    m: { en: ['Closed contact: R ≈ 0 Ω', 'Open contact: R ≈ ∞'], de: ['Geschlossener Kontakt: R ≈ 0 Ω', 'Offener Kontakt: R ≈ ∞'] },
    q: q(T('A doorbell uses…', 'Eine Türklingel benutzt…'), [T('a switch', 'einen Schalter'), T('a push button', 'einen Taster'), T('a fuse', 'eine Sicherung')], 1) });

  les({ id: 's2', track: 'switches', t: T('Two-way light switch', 'Wechselschaltung'),
    b: { en: ['On a staircase you want to switch the light at the top **and** at the bottom. Two **changeover switches** connected by two wires make that possible.', 'Each switch can turn the lamp on or off, whatever the other one does.'], de: ['Im Treppenhaus willst du das Licht oben **und** unten schalten. Zwei **Umschalter**, verbunden mit zwei Leitungen, machen das möglich.', 'Jeder Schalter kann die Lampe ein- oder ausschalten, egal was der andere macht.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 6 }], ['S1', 'spdt', -5, -6, 0, { up: true }, 'bottom'], ['S2', 'spdt', 3, -6, 2, { up: true }, 'top'], ['L', 'bulb', 9, 0, 1]],
      wires: [['B.+', 'S1.COM', 'red'], ['S1.A', 'S2.B', 'yellow'], ['S1.B', 'S2.A', 'blue'], ['S2.COM', 'L.1', 'red'], ['L.2', 'B.−', 'black']] },
    tasks: [{ t: T('Turn the light on with the **bottom** switch.', 'Schalte das Licht mit dem **unteren** Schalter ein.'), ok: function (a) { return seen(a, 'b', a.lit('L') && a.prop('S1', 'up') === false); } },
      { t: T('Turn it off with the **top** switch, then on again.', 'Schalte es mit dem **oberen** Schalter aus und wieder ein.'), ok: function (a) { seen(a, 'off', a.memo.b && !a.lit('L') && a.prop('S2', 'up') === false); return a.memo.off && a.lit('L') && a.prop('S2', 'up') === true; } }],
    m: { en: ['Lamp on ⇔ both switches in matching positions', 'This is an XNOR function'], de: ['Lampe an ⇔ beide Schalter gleich gestellt', 'Das ist eine XNOR-Funktion'] },
    q: q(T('How many wires run between the two changeover switches?', 'Wie viele Leitungen verbinden die beiden Umschalter?'), [T('1', '1'), T('2', '2'), T('3', '3')], 1) });

  les({ id: 's3', track: 'switches', t: T('AND and OR with switches', 'UND und ODER mit Schaltern'),
    b: { en: ['Two switches **in series**: the lamp only lights if A **and** B are closed. That is an **AND** circuit — like a machine that needs two hands on two buttons.', 'Two switches **in parallel**: A **or** B is enough. That is **OR**.'], de: ['Zwei Schalter **in Reihe**: Die Lampe leuchtet nur, wenn A **und** B geschlossen sind. Das ist eine **UND**-Schaltung – wie eine Maschine, die beide Hände an zwei Tastern braucht.', 'Zwei Schalter **parallel**: A **oder** B reicht. Das ist **ODER**.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 6 }], ['A1', 'switch', -6, -6, 0, {}, 'A'], ['B1', 'switch', 0, -6, 0, {}, 'B'], ['L1', 'bulb', 7, -6, 0, {}, 'AND'], ['A2', 'switch', -3, 3, 0, {}, 'C'], ['B2', 'switch', -3, 8, 0, {}, 'D'], ['L2', 'bulb', 7, 3, 0, {}, 'OR']],
      wires: [['B.+', 'A1.1', 'red'], ['A1.2', 'B1.1', 'red'], ['B1.2', 'L1.1', 'red'], ['L1.2', 'B.−', 'black'], ['B.+', 'A2.1', 'red'], ['B.+', 'B2.1', 'red'], ['A2.2', 'L2.1', 'red'], ['B2.2', 'A2.2', 'red'], ['L2.2', 'B.−', 'black']] },
    tasks: [{ t: T('Light the **AND** lamp.', 'Bring die **UND**-Lampe zum Leuchten.'), ok: function (a) { return a.lit('L1'); } },
      { t: T('Light the **OR** lamp with only **one** switch.', 'Bring die **ODER**-Lampe mit nur **einem** Schalter zum Leuchten.'), ok: function (a) { return a.lit('L2') && a.prop('A2', 'on') !== a.prop('B2', 'on'); } }],
    m: { en: ['AND: Y = A · B', 'OR: Y = A + B'], de: ['UND: Y = A · B', 'ODER: Y = A + B'] },
    q: q(T('Switches in parallel form an…', 'Parallele Schalter bilden ein…'), [T('AND', 'UND'), T('OR', 'ODER'), T('NOT', 'NICHT')], 1) });

  les({ id: 's4', track: 'switches', t: T('The relay', 'Das Relais'),
    b: { en: ['A **relay** is a switch flipped by an electromagnet. A small current through the coil (C1–C2) pulls the contact from **NC** (normally closed) over to **NO** (normally open).', 'This lets a tiny circuit safely switch a completely separate, bigger one.'], de: ['Ein **Relais** ist ein Schalter, den ein Elektromagnet umlegt. Ein kleiner Strom durch die Spule (C1–C2) zieht den Kontakt von **NC** (Ruhekontakt) nach **NO** (Arbeitskontakt).', 'So kann ein winziger Stromkreis sicher einen völlig getrennten, größeren schalten.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 6 }], ['S', 'switch', -7, -5, 0], ['K', 'relay', 0, 0, 0], ['P', 'psu', 12, 8, 2, { V: 12 }], ['L1', 'bulb', 8, -4, 0, { V: 12, P: 2 }, 'NO lamp'], ['L2', 'bulb', 8, 4, 0, { V: 12, P: 2 }, 'NC lamp']],
      wires: [['B.+', 'S.1', 'red'], ['S.2', 'K.C1', 'red'], ['K.C2', 'B.−', 'black'], ['P.+', 'K.COM', 'orange'], ['K.NO', 'L1.1', 'orange'], ['K.NC', 'L2.1', 'orange'], ['L1.2', 'P.−', 'black'], ['L2.2', 'P.−', 'black']] },
    tasks: [{ t: T('Close the switch: the relay clicks over to the **NO** lamp.', 'Schließe den Schalter: Das Relais klickt zur **NO**-Lampe.'), ok: function (a) { return a.lit('L1') && !a.lit('L2'); } }],
    m: { en: ['Coil current = 6 V / 70 Ω ≈ 86 mA', 'Pull-in at ≈ 45 mA'], de: ['Spulenstrom = 6 V / 70 Ω ≈ 86 mA', 'Anzug bei ≈ 45 mA'] },
    q: q(T('Which contact is connected when the coil has no current?', 'Welcher Kontakt ist verbunden, wenn die Spule stromlos ist?'), [T('NO', 'NO'), T('NC', 'NC'), T('Both', 'Beide')], 1) });

  /* ====================== TRANSISTORS ====================== */
  les({ id: 't1', track: 'transistors', t: T('The transistor as a switch', 'Der Transistor als Schalter'),
    b: { en: ['An **NPN transistor** has three legs: **C**ollector, **B**ase, **E**mitter. A small current into the base lets a much bigger current flow from collector to emitter.', 'So a tiny button current can switch a bright lamp or motor.'], de: ['Ein **NPN-Transistor** hat drei Beine: **C** (Kollektor), **B** (Basis), **E** (Emitter). Ein kleiner Basisstrom lässt einen viel größeren Strom vom Kollektor zum Emitter fließen.', 'So kann ein winziger Tasterstrom eine helle Lampe oder einen Motor schalten.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 9 }], ['K', 'button', -7, 0, 0], ['RB', 'resistor', -2, 0, 0, { R: 10000 }], ['Q', 'npn', 3, 0, 0], ['L', 'bulb', 3, -7, 1, { V: 9, P: 1 }]],
      wires: [['B.+', 'K.1', 'red'], ['K.2', 'RB.1', 'yellow'], ['RB.2', 'Q.B', 'yellow'], ['B.+', 'L.1', 'red'], ['L.2', 'Q.C', 'red'], ['Q.E', 'B.−', 'black']] },
    tasks: [{ t: T('Press the button — the lamp turns on.', 'Drücke den Taster – die Lampe geht an.'), ok: function (a) { return a.lit('L'); } },
      { t: T('Tap the transistor while pressing: compare Ib and Ic.', 'Tippe den Transistor beim Drücken an: Vergleiche Ib und Ic.'), ok: function (a) { var s = a.st('Q'); return s.q && Math.abs(s.q.ic) > 0.05; } }],
    m: { en: ['I_B = (9 V − 0.7 V) / 10 kΩ ≈ 0.83 mA', 'I_C ≈ 110 mA'], de: ['I_B = (9 V − 0,7 V) / 10 kΩ ≈ 0,83 mA', 'I_C ≈ 110 mA'] },
    q: q(T('Which leg controls an NPN transistor?', 'Welches Bein steuert einen NPN-Transistor?'), [T('Collector', 'Kollektor'), T('Base', 'Basis'), T('Emitter', 'Emitter')], 1) });

  les({ id: 't2', track: 'transistors', t: T('Current gain β', 'Stromverstärkung β'),
    b: { en: ['In its active region the collector current is β (beta) times the base current: I_C = β × I_B.', 'Turn the pot to change the base current and watch the collector current follow — about 150 times bigger.'], de: ['Im aktiven Bereich ist der Kollektorstrom β-mal so groß wie der Basisstrom: I_C = β × I_B.', 'Dreh am Poti, um den Basisstrom zu ändern, und sieh, wie der Kollektorstrom folgt – etwa 150-mal größer.'] },
    c: { parts: [['B', 'psu', -14, 0, 0, { V: 9 }], ['P', 'pot', -7, -4, 0, { R: 10000, pos: 30 }], ['RB', 'resistor', -2, 2, 0, { R: 100000 }], ['Q', 'npn', 4, 2, 0], ['RC', 'resistor', 4, -6, 1, { R: 220 }], ['A', 'ammeter', 10, -4, 1]],
      wires: [['B.+', 'P.B', 'red'], ['P.A', 'B.−', 'black'], ['P.W', 'RB.1', 'yellow'], ['RB.2', 'Q.B', 'yellow'], ['B.+', 'RC.1', 'red'], ['RC.2', 'A.+', 'red'], ['A.−', 'Q.C', 'red'], ['Q.E', 'B.−', 'black']] },
    tasks: [{ t: T('Turn the pot to get about **10 mA** collector current.', 'Dreh das Poti auf etwa **10 mA** Kollektorstrom.'), ok: function (a) { return near(a.I('A'), 0.01, 0.0015); } },
      { t: T('Set the transistor’s β to 300 and watch the current double.', 'Stelle β des Transistors auf 300 und sieh, wie sich der Strom verdoppelt.'), ok: function (a) { return +a.prop('Q', 'beta') >= 300; } }],
    m: { en: ['I_C = β × I_B', '150 × 67 µA ≈ 10 mA'], de: ['I_C = β × I_B', '150 × 67 µA ≈ 10 mA'] },
    q: q(T('β = 100 and I_B = 0.2 mA. I_C = ?', 'β = 100 und I_B = 0,2 mA. I_C = ?'), [T('2 mA', '2 mA'), T('20 mA', '20 mA'), T('200 mA', '200 mA')], 1) });

  les({ id: 't3', track: 'transistors', t: T('Automatic night light', 'Automatisches Nachtlicht'),
    b: { en: ['An LDR and a resistor form a divider that drives the transistor base. In the dark the LDR’s resistance rises, the base voltage rises, the transistor turns on — the LED lights.', 'This is how street lamps switch themselves on.'], de: ['Ein LDR und ein Widerstand bilden einen Teiler, der die Transistorbasis steuert. Im Dunkeln steigt der LDR-Widerstand, damit die Basisspannung – der Transistor schaltet ein, die LED leuchtet.', 'So schalten sich Straßenlaternen selbst ein.'] },
    c: { parts: [['B', 'battery', -14, 0, 1, { V: 9 }], ['R1', 'resistor', -6, -5, 1, { R: 47000 }], ['D', 'ldr', -6, 4, 1, { light: 80 }], ['RB', 'resistor', 0, 0, 0, { R: 1000 }], ['Q', 'npn', 5, 0, 0], ['RC', 'resistor', 5, -8, 1, { R: 470 }], ['L', 'led', 10, -4, 1, { color: 'yellow' }]],
      wires: [['B.+', 'R1.1', 'red'], ['R1.2', 'D.1'], ['D.2', 'B.−', 'black'], ['R1.2', 'RB.1', 'yellow'], ['RB.2', 'Q.B', 'yellow'], ['B.+', 'RC.1', 'red'], ['RC.2', 'L.A'], ['L.K', 'Q.C'], ['Q.E', 'B.−', 'black']] },
    tasks: [{ t: T('It is bright: the LED is off. Make it **dark** (light < 20 %).', 'Es ist hell: Die LED ist aus. Mach es **dunkel** (Licht < 20 %).'), ok: function (a) { return +a.prop('D', 'light') < 20 && a.lit('L'); } }],
    m: { en: ['Dark: R_LDR ≫ 47 kΩ → V_B > 0.7 V → ON', 'Bright: R_LDR ≪ 47 kΩ → V_B < 0.6 V → OFF'], de: ['Dunkel: R_LDR ≫ 47 kΩ → U_B > 0,7 V → AN', 'Hell: R_LDR ≪ 47 kΩ → U_B < 0,6 V → AUS'] },
    q: q(T('Swap the LDR and the 47 k resistor. Now the LED lights when…', 'Tausche LDR und 47k-Widerstand. Jetzt leuchtet die LED, wenn es…'), [T('it is dark', 'dunkel ist'), T('it is bright', 'hell ist'), T('never', 'nie')], 1) });

  les({ id: 't4', track: 'transistors', t: T('PNP: switching the plus side', 'PNP: die Plusseite schalten'),
    b: { en: ['A **PNP transistor** is the mirror image of NPN: its emitter goes to **+**, and it turns on when the base is pulled **lower** than the emitter.', 'It is used to switch the positive supply of a load (“high-side switch”).'], de: ['Ein **PNP-Transistor** ist das Spiegelbild des NPN: Der Emitter liegt an **+**, und er schaltet ein, wenn die Basis **tiefer** als der Emitter gezogen wird.', 'Damit schaltet man die Plusseite einer Last („High-Side-Schalter“).'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 9 }], ['Q', 'pnp', 3, -5, 0], ['RB', 'resistor', -3, -5, 0, { R: 10000 }], ['K', 'button', -3, 3, 1], ['RU', 'resistor', -8, -9, 0, { R: 47000 }], ['L', 'bulb', 3, 5, 1, { V: 9, P: 1 }]],
      wires: [['B.+', 'Q.E', 'red'], ['Q.C', 'L.1', 'red'], ['L.2', 'B.−', 'black'], ['RB.2', 'Q.B', 'yellow'], ['RB.1', 'K.1', 'yellow'], ['K.2', 'B.−', 'black'], ['B.+', 'RU.1', 'red'], ['RU.2', 'RB.1', 'yellow']] },
    tasks: [{ t: T('Press the button to pull the base low — the lamp lights.', 'Drücke den Taster, um die Basis nach unten zu ziehen – die Lampe leuchtet.'), ok: function (a) { return a.lit('L'); } }],
    m: { en: ['PNP on when V_B < V_E − 0.7 V'], de: ['PNP leitet, wenn U_B < U_E − 0,7 V'] },
    q: q(T('Where does the emitter of a PNP high-side switch go?', 'Wohin geht der Emitter eines PNP-High-Side-Schalters?'), [T('To ground', 'An Masse'), T('To +', 'An +'), T('To the load', 'An die Last')], 1) });

  les({ id: 't5', track: 'transistors', t: T('MOSFET motor driver', 'MOSFET-Motortreiber'),
    b: { en: ['A **MOSFET** is controlled by **voltage**, not current: once the gate is a few volts above the source, the drain–source path turns on hard.', 'Motors are coils: when they are switched off they make a voltage spike. A **flyback diode** across the motor catches it.'], de: ['Ein **MOSFET** wird durch **Spannung** gesteuert, nicht durch Strom: Liegt das Gate einige Volt über der Source, schaltet die Drain-Source-Strecke voll durch.', 'Motoren sind Spulen: Beim Ausschalten erzeugen sie eine Spannungsspitze. Eine **Freilaufdiode** parallel zum Motor fängt sie ab.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 9 }], ['S', 'switch', -6, -2, 0], ['RG', 'resistor', -6, 5, 1, { R: 100000 }], ['M1', 'nmos', 4, 2, 0], ['M', 'motor', 4, -7, 1], ['D', 'diode', 9, -7, 3, { model: '1N4001' }]],
      wires: [['B.+', 'S.1', 'red'], ['S.2', 'M1.G', 'yellow'], ['M1.G', 'RG.1', 'yellow'], ['RG.2', 'B.−', 'black'], ['B.+', 'M.1', 'red'], ['M.2', 'M1.D'], ['M1.S', 'B.−', 'black'], ['D.K', 'M.1', 'red'], ['D.A', 'M.2']] },
    tasks: [{ t: T('Switch on the gate — the motor spins.', 'Schalte das Gate ein – der Motor dreht sich.'), ok: function (a) { return a.I('M') > 0.05; } },
      { t: T('Tap the MOSFET: almost no gate current, but a big drain current.', 'Tippe den MOSFET an: kaum Gate-Strom, aber großer Drain-Strom.'), ok: function (a) { var s = a.st('M1'); return s.m && Math.abs(s.m.id) > 0.05; } }],
    m: { en: ['On when V_GS > V_th (≈ 2 V)', 'Gate current ≈ 0'], de: ['Leitet, wenn U_GS > U_th (≈ 2 V)', 'Gate-Strom ≈ 0'] },
    q: q(T('What protects the MOSFET from the motor’s spike?', 'Was schützt den MOSFET vor der Spannungsspitze des Motors?'), [T('A flyback diode', 'Eine Freilaufdiode'), T('A bigger motor', 'Ein größerer Motor'), T('A fuse', 'Eine Sicherung')], 0) });

  les({ id: 't6', track: 'transistors', t: T('Darlington pair', 'Darlington-Schaltung'),
    b: { en: ['Two transistors chained together multiply their gains: β ≈ β1 × β2. A finger touching a 1 MΩ resistor would be enough to switch on a lamp.', 'The price: about 1.4 V between base and emitter instead of 0.7 V.'], de: ['Zwei verkettete Transistoren multiplizieren ihre Verstärkung: β ≈ β1 × β2. Ein Finger an 1 MΩ würde reichen, um eine Lampe einzuschalten.', 'Der Preis: etwa 1,4 V zwischen Basis und Emitter statt 0,7 V.'] },
    c: { parts: [['B', 'battery', -12, 0, 1, { V: 9 }], ['K', 'button', -7, 0, 0, {}, 'touch'], ['RB', 'resistor', -2, 0, 0, { R: 1000000 }], ['Q1', 'npn', 2, 0, 0], ['Q2', 'npn', 7, 4, 0], ['L', 'led', 7, -9, 1, { color: 'blue' }], ['RC', 'resistor', 7, -4, 1, { R: 330 }]],
      wires: [['B.+', 'K.1', 'red'], ['K.2', 'RB.1', 'yellow'], ['RB.2', 'Q1.B', 'yellow'], ['Q1.E', 'Q2.B', 'yellow'], ['Q1.C', 'RC.2'], ['B.+', 'L.A', 'red'], ['L.K', 'RC.1'], ['RC.2', 'Q2.C'], ['Q2.E', 'B.−', 'black']] },
    tasks: [{ t: T('Press **touch**: 8 µA through 1 MΩ is enough to light the LED.', 'Drücke **touch**: 8 µA durch 1 MΩ reichen, um die LED einzuschalten.'), ok: function (a) { return a.lit('L'); } }],
    m: { en: ['β_total ≈ β1 × β2 = 150 × 150 = 22 500', 'V_BE ≈ 1.4 V'], de: ['β_gesamt ≈ β1 × β2 = 150 × 150 = 22 500', 'U_BE ≈ 1,4 V'] },
    q: q(T('Two transistors with β = 100 as a Darlington give about…', 'Zwei Transistoren mit β = 100 als Darlington ergeben etwa…'), [T('200', '200'), T('1000', '1000'), T('10 000', '10 000')], 2) });

  les({ id: 't7', track: 'transistors', t: T('Driving a relay', 'Ein Relais ansteuern'),
    b: { en: ['A relay coil needs more current than a sensor or microcontroller pin can give. A transistor does the heavy lifting.', 'Again a **flyback diode** across the coil is essential — without it the switch-off spike can destroy the transistor.'], de: ['Eine Relaisspule braucht mehr Strom, als ein Sensor oder Mikrocontroller-Pin liefern kann. Ein Transistor übernimmt die schwere Arbeit.', 'Auch hier ist eine **Freilaufdiode** über der Spule Pflicht – ohne sie kann die Ausschaltspitze den Transistor zerstören.'] },
    c: { parts: [['B', 'battery', -14, 0, 1, { V: 9 }], ['S', 'switch', -9, 2, 0], ['RB', 'resistor', -4, 2, 0, { R: 4700 }], ['Q', 'npn', 1, 2, 0], ['K', 'relay', 6, -7, 0], ['D', 'diode', -2, -7, 1, { model: '1N4001' }], ['L', 'bulb', 14, -1, 1, { V: 9, P: 2 }]],
      wires: [['B.+', 'S.1', 'red'], ['S.2', 'RB.1', 'yellow'], ['RB.2', 'Q.B', 'yellow'], ['B.+', 'K.C1', 'red'], ['K.C2', 'Q.C'], ['Q.E', 'B.−', 'black'], ['D.K', 'K.C1', 'red'], ['D.A', 'K.C2'], ['B.+', 'K.COM', 'orange'], ['K.NO', 'L.1', 'orange'], ['L.2', 'B.−', 'black']] },
    tasks: [{ t: T('Switch on — the relay clicks and the lamp lights.', 'Einschalten – das Relais klickt und die Lampe leuchtet.'), ok: function (a) { return a.lit('L'); } },
      { t: T('Delete the diode and switch off: watch the spike warning on the coil.', 'Lösche die Diode und schalte aus: Achte auf die Spannungsspitze an der Spule.'), ok: function (a) { return a.count('diode') === 0 && !a.prop('S', 'on'); } }],
    m: { en: ['V_spike = L × dI/dt', 'With diode: V_spike ≈ 0.7 V'], de: ['U_Spitze = L × dI/dt', 'Mit Diode: U_Spitze ≈ 0,7 V'] },
    q: q(T('Which way round goes the flyback diode?', 'Wie herum gehört die Freilaufdiode?'), [T('Cathode to +, across the coil', 'Kathode an +, parallel zur Spule'), T('Anode to +, across the coil', 'Anode an +, parallel zur Spule'), T('In series with the coil', 'In Reihe zur Spule')], 0) });

  /* ====================== SENSORS ====================== */
  les({ id: 'se1', track: 'sensors', t: T('Pull-down resistors', 'Pull-down-Widerstände'),
    b: { en: ['A digital input must always see a clear **HIGH** or **LOW**. A button alone leaves the input **floating** when released — it could read anything.', 'A **pull-down resistor** gently holds the input at 0 V; pressing the button overrides it with 5 V.'], de: ['Ein Digitaleingang muss immer ein klares **HIGH** oder **LOW** sehen. Ein Taster allein lässt den Eingang beim Loslassen **schweben** – er könnte alles lesen.', 'Ein **Pull-down-Widerstand** hält den Eingang sanft auf 0 V; ein Tastendruck überstimmt ihn mit 5 V.'] },
    c: { parts: [['B', 'rail', -8, -8, 0, { V: 5 }], ['K', 'button', -3, -4, 1], ['R', 'resistor', -3, 4, 1, { R: 10000 }], ['G', 'ground', -3, 9, 0], ['N', 'not', 4, 0, 0], ['L', 'led', 10, 3, 1, { color: 'green' }], ['RL', 'resistor', 10, -3, 1, { R: 330 }], ['G2', 'ground', 10, 9, 0]],
      wires: [['B.+', 'K.1', 'red'], ['K.2', 'R.1', 'yellow'], ['R.2', 'G.GND', 'black'], ['K.2', 'N.A', 'yellow'], ['N.Y', 'RL.1'], ['RL.2', 'L.A'], ['L.K', 'G2.GND', 'black']] },
    tasks: [{ t: T('Press the button: the input goes HIGH, the NOT gate output goes LOW.', 'Drücke den Taster: Der Eingang wird HIGH, der Ausgang des NICHT-Gatters LOW.'), ok: function (a) { return !!a.st('K').pressed && !a.lit('L'); } }],
    m: { en: ['Released: V_in = 0 V (through 10 kΩ)', 'Pressed: V_in = 5 V, I = 5 V / 10 kΩ = 0.5 mA'], de: ['Losgelassen: U_ein = 0 V (über 10 kΩ)', 'Gedrückt: U_ein = 5 V, I = 5 V / 10 kΩ = 0,5 mA'] },
    q: q(T('Without a pull-down, a released button input is…', 'Ohne Pull-down ist ein losgelassener Tastereingang…'), [T('always LOW', 'immer LOW'), T('floating (undefined)', 'schwebend (undefiniert)'), T('always HIGH', 'immer HIGH')], 1) });

  les({ id: 'se2', track: 'sensors', t: T('Temperature sensor', 'Temperatursensor'),
    b: { en: ['This sensor gives **10 mV per °C**: at 25 °C its output is 0.25 V. A comparator watches it and turns on a warning LED above a set limit.', 'The pot sets the limit.'], de: ['Dieser Sensor liefert **10 mV pro °C**: Bei 25 °C sind es 0,25 V. Ein Komparator überwacht ihn und schaltet oberhalb einer Grenze eine Warn-LED ein.', 'Das Poti stellt die Grenze ein.'] },
    c: { parts: [['B', 'psu', -14, 0, 0, { V: 5 }], ['T', 'tempsensor', -6, 2, 0, { T: 25 }], ['P', 'pot', -6, -8, 0, { R: 10000, pos: 8 }], ['C', 'comparator', 3, -2, 0], ['R', 'resistor', 9, -6, 1, { R: 330 }], ['L', 'led', 9, 3, 1, { color: 'red' }]],
      wires: [['B.+', 'T.+', 'red'], ['T.GND', 'B.−', 'black'], ['T.OUT', 'C.+', 'yellow'], ['B.+', 'P.B', 'red'], ['P.A', 'B.−', 'black'], ['P.W', 'C.−', 'blue'], ['B.+', 'C.V+', 'red'], ['C.V−', 'B.−', 'black'], ['C.OUT', 'R.1'], ['R.2', 'L.A'], ['L.K', 'B.−', 'black']] },
    tasks: [{ t: T('Heat the sensor above **40 °C** — the alarm LED lights.', 'Erwärme den Sensor über **40 °C** – die Alarm-LED leuchtet.'), ok: function (a) { return +a.prop('T', 'T') > 40 && a.lit('L'); } },
      { t: T('Turn the pot so the alarm only comes at **60 °C**.', 'Stelle das Poti so, dass der Alarm erst bei **60 °C** kommt.'), ok: function (a) { return near(+a.prop('P', 'pos') * 0.05, 0.6, 0.06); } }],
    m: { en: ['V_out = 10 mV/°C × T', '40 °C → 0.40 V', 'Limit = 5 V × pos'], de: ['U_aus = 10 mV/°C × T', '40 °C → 0,40 V', 'Grenze = 5 V × Stellung'] },
    q: q(T('The sensor reads 0.72 V. What is the temperature?', 'Der Sensor zeigt 0,72 V. Wie warm ist es?'), [T('7.2 °C', '7,2 °C'), T('72 °C', '72 °C'), T('720 °C', '720 °C')], 1) });

  les({ id: 'se3', track: 'sensors', t: T('Motion alarm', 'Bewegungsalarm'),
    b: { en: ['A **PIR** motion sensor sees warm bodies moving. Its OUT pin goes HIGH (3.3 V) when it detects motion.', 'Here it drives a transistor and a buzzer — a tiny burglar alarm.'], de: ['Ein **PIR**-Bewegungsmelder sieht warme Körper, die sich bewegen. Sein OUT-Pin geht auf HIGH (3,3 V), wenn er Bewegung erkennt.', 'Hier steuert er einen Transistor und einen Summer – eine kleine Alarmanlage.'] },
    c: { parts: [['B', 'battery', -14, 0, 1, { V: 9 }], ['P', 'pir', -7, -5, 0], ['RB', 'resistor', -1, 2, 0, { R: 4700 }], ['Q', 'npn', 4, 2, 0], ['Z', 'buzzer', 4, -6, 1]],
      wires: [['B.+', 'P.+', 'red'], ['P.GND', 'B.−', 'black'], ['P.OUT', 'RB.1', 'yellow'], ['RB.2', 'Q.B', 'yellow'], ['B.+', 'Z.+', 'red'], ['Z.−', 'Q.C'], ['Q.E', 'B.−', 'black']] },
    tasks: [{ t: T('Tap the sensor to simulate someone walking by.', 'Tippe den Sensor an, um jemanden vorbeigehen zu lassen.'), ok: function (a) { return !!a.st('Z').on; } }],
    m: { en: ['I_B = (3.3 V − 0.7 V) / 4.7 kΩ ≈ 0.55 mA'], de: ['I_B = (3,3 V − 0,7 V) / 4,7 kΩ ≈ 0,55 mA'] },
    q: q(T('What does a PIR sensor detect?', 'Was erkennt ein PIR-Sensor?'), [T('Sound', 'Schall'), T('Moving warm bodies', 'Bewegte warme Körper'), T('Magnets', 'Magnete')], 1) });

  les({ id: 'se4', track: 'sensors', t: T('Solar power', 'Solarstrom'),
    b: { en: ['A **solar panel** turns light into electricity. Less light → less current, and the motor slows down.', 'Its output depends heavily on the light — that’s why solar systems store energy in batteries.'], de: ['Ein **Solarmodul** wandelt Licht in Strom. Weniger Licht → weniger Strom, der Motor wird langsamer.', 'Die Leistung hängt stark vom Licht ab – deshalb speichern Solaranlagen Energie in Akkus.'] },
    c: { parts: [['S', 'solar', -6, -2, 0, { light: 80 }], ['A', 'ammeter', 2, -6, 2], ['M', 'motor', 8, 0, 1]], wires: [['S.+', 'A.+', 'red'], ['A.−', 'M.1', 'red'], ['M.2', 'S.−', 'black']] },
    tasks: [{ t: T('Set the light to **100 %** — full speed.', 'Stelle das Licht auf **100 %** – volle Fahrt.'), ok: function (a) { return +a.prop('S', 'light') >= 100; } },
      { t: T('Cover the panel (light **10 %**) — the motor almost stops.', 'Deck das Modul ab (Licht **10 %**) – der Motor bleibt fast stehen.'), ok: function (a) { return +a.prop('S', 'light') <= 10; } }],
    m: { en: ['P = V × I', 'I_sc grows with the light'], de: ['P = U × I', 'I_k wächst mit dem Licht'] },
    q: q(T('A cloud covers the sun. The panel’s current…', 'Eine Wolke verdeckt die Sonne. Der Strom des Moduls…'), [T('rises', 'steigt'), T('falls', 'sinkt'), T('stays the same', 'bleibt gleich')], 1) });

  les({ id: 'se5', track: 'sensors', t: T('Frost warning', 'Frostwarnung'),
    b: { en: ['A thermistor divider and a transistor make a frost warning: when it gets cold the NTC’s resistance rises, so does the base voltage, and a blue LED comes on.', 'The trimmer (VR) sets the temperature where it switches — about 5 °C here.'], de: ['Ein Heißleiter-Teiler und ein Transistor ergeben eine Frostwarnung: Wird es kalt, steigt der NTC-Widerstand, damit die Basisspannung, und eine blaue LED geht an.', 'Der Trimmer (VR) legt die Schalttemperatur fest – hier etwa 5 °C.'] },
    c: { parts: [['B', 'battery', -14, 0, 1, { V: 9 }], ['VR', 'pot', -7, -6, 1, { R: 47000, pos: 57 }], ['N', 'ntc', -7, 4, 1, { T: 20, R25: 1000 }], ['RB', 'resistor', -1, 0, 0, { R: 2200 }], ['Q', 'npn', 4, 0, 0], ['RC', 'resistor', 4, -8, 1, { R: 330 }], ['L', 'led', 9, -4, 1, { color: 'blue' }]],
      wires: [['B.+', 'VR.A', 'red'], ['VR.W', 'N.1'], ['N.2', 'B.−', 'black'], ['VR.W', 'RB.1', 'yellow'], ['RB.2', 'Q.B', 'yellow'], ['B.+', 'RC.1', 'red'], ['RC.2', 'L.A'], ['L.K', 'Q.C'], ['Q.E', 'B.−', 'black']] },
    tasks: [{ t: T('Cool the thermistor to **−5 °C**: frost warning on.', 'Kühle den Heißleiter auf **−5 °C**: Frostwarnung an.'), ok: function (a) { var ok = +a.prop('N', 'T') <= -5 && a.lit('L'); if (ok) a.memo.c = 1; return ok; } },
      { t: T('Warm it to **20 °C**: the warning goes off.', 'Wärme ihn auf **20 °C**: Die Warnung geht aus.'), ok: function (a) { return a.memo.c && +a.prop('N', 'T') >= 20 && !a.lit('L'); } }],
    m: { en: ['NTC 1 kΩ: at 20 °C ≈ 1.25 kΩ, at −5 °C ≈ 4.4 kΩ', 'V_B = 9 V × R_NTC / (27 kΩ + R_NTC)', '20 °C: 0.4 V (off) · −5 °C: 1.3 V (on)'], de: ['NTC 1 kΩ: bei 20 °C ≈ 1,25 kΩ, bei −5 °C ≈ 4,4 kΩ', 'U_B = 9 V × R_NTC / (27 kΩ + R_NTC)', '20 °C: 0,4 V (aus) · −5 °C: 1,3 V (an)'] },
    q: q(T('Why does the LED come on when it gets cold?', 'Warum geht die LED bei Kälte an?'), [T('The NTC resistance rises, so the base voltage rises', 'Der NTC-Widerstand steigt, damit die Basisspannung'), T('The battery gets stronger', 'Die Batterie wird stärker'), T('The LED likes cold', 'Die LED mag Kälte')], 0) });
})();
