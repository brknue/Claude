# DIYLab

Learn electronics by building it. Hands-on lessons with live circuits, an endless workshop to build anything, a programmable microcontroller and a guide to every part. Runs in the browser on phones, tablets and computers. No server, no web fonts, no trackers; projects stay in your browser.

Open: https://brknue.github.io/Claude/diylab/

## What is inside

- **77 lessons in 12 tracks**: circuit basics, resistors, diodes and LEDs, capacitors, switches and relays, transistors, sensors, op-amps, the 555 timer, logic gates, microcontroller programming and small projects. Every lesson has a live circuit, tasks that tick themselves off when you do them, the maths behind it and a quick check.
- **Workshop**: an endless board with pan and zoom, a minimap, undo/redo, copy/paste, rotate, wire colours and notes. Find parts in the parts drawer by searching their names, give any part your own name, and find parts on the board by name. Save projects in the browser, download or open `.diylab.json` files, or share a circuit as a link. 12 ready-made examples.
- **56 components**: batteries, power supply, resistors, potentiometers, LDR, thermistor, capacitors, inductor, diodes, Zener, LEDs and RGB LED, NPN/PNP transistors, MOSFET, op-amp, 555 timer, logic gates, D flip-flop, counter and decoder, 7-segment display, buzzer, motor, servo, relay, fuse, switches and buttons, meters, oscilloscope and more.
- **Components page**: what each part is, how it works, where it is used, its formula, its pins and a live demo circuit.
- **Microcontroller**: an Arduino-like board programmed in a small C dialect (`pinMode`, `digitalWrite`, `analogRead`, `analogWrite`, `tone`, `Serial.println`, `delay`, `millis`, arrays, functions…), with a code editor, error messages with line numbers, a serial monitor and 13 example programs.
- **Simulator**: modified nodal analysis with Newton iteration (diodes, transistors, op-amps), capacitors and inductors over time, burnt LEDs and blown fuses, moving dots that show the current.
- **3D view**: press **3D** on any lesson, the workshop or a component demo to see the circuit as a real board you can spin round and zoom. Every part is a real 3D model made in code (banded resistors, domed LEDs, a 9 V battery, TO-92 and TO-220 transistors, breakout boards, the microcontroller board and more), and wires are jumper cables with plugs that arch over parts and each other. Parts cast shadows, LEDs and bulbs light the board, and you can still tap switches and buttons. three.js is loaded only when you press the button.
- **Real and schematic look**, dark mode, and the interface in 20 languages (English, German, Turkish, Spanish, French, Italian, Portuguese, Dutch, Polish, Russian, Ukrainian, Arabic, Persian, Hindi, Chinese, Japanese, Korean, Indonesian, Vietnamese, Swedish), right-to-left for Arabic and Persian. "More languages" offers about 90 more through Google Translate (only if you pick one). Lesson and component texts are in English and German.

A much simpler, black-and-white version: [Simple DIYLab](../simple-diylab/).

## Files

- `index.html`: page shell
- `css/app.css`: styles (light and dark)
- `js/i18n.js`: interface texts
- `js/sim.js`: circuit simulator
- `js/parts.js`: the 56 components (electrical models and settings)
- `js/mcu.js`: microcontroller compiler and runtime
- `js/draw.js`: drawings of every part, real and schematic
- `js/view.js`: canvas view (pan, zoom, wiring, selection, undo)
- `js/lessons.js`, `js/lessons2.js`: lessons, example programs and example projects
- `js/info.js`: component guide texts and demo circuits
- `js/app.js`: pages, workshop, inspector, code editor, saving
- `js/view3d.js`: the 3D view (ES module)
- `vendor/three/`: [three.js](https://threejs.org/) r160 with its OrbitControls, RoomEnvironment and RoundedBoxGeometry add-ons (MIT licence, see `vendor/three/LICENSE`)
