# Spark Lab

Learn electronics by building. A free course with a live circuit simulator, a parts guide and an endless workshop, all in the browser.

Live: https://brknue.github.io/Claude/spark-lab/

## What is in it

- **93 lessons in 12 chapters**: basics, resistors, diodes and LEDs, capacitors, coils and magnets, switches, transistors, sensors, op-amps, the 555 timer, logic, and power and projects. Every lesson has a working circuit, small tasks that tick themselves off when you do them, and an optional maths tab.
- **Workshop**: an endless board for building anything.
  - 77 parts in the list, which you can search by name or filter by category.
  - Tap a part or drag it onto the board.
  - Wire by dragging from pin to pin. On a phone, tap one pin and then another.
  - Give parts your own names, and find any part on the board with Ctrl+F or the search button.
  - Undo and redo, copy and paste, select an area, colour wires, and use the minimap.
- **Projects** are saved automatically in this browser. You can export or import them as files, share them as a link, or save a picture (PNG).
- **Parts guide**: how each of the 68 part types works, with a real-look picture, its circuit symbol, typical values, the lessons that use it, and a live demo.
- **Simulation**: the circuit is really solved, using modified nodal analysis with Newton–Raphson for diodes and transistors. Too much current burns out an LED, fuses blow, and capacitors burst when put in backwards. One tap repairs them.
- **Views**: realistic parts, circuit symbols, or a 3D view you can spin round. Every part has its own 3D model, built in code (lathed resistor bodies with real colour bands, glowing LEDs and bulbs, chips on breakout boards, meters with live displays), and wires are smooth cables that lie on the mat, climb over parts and over each other instead of passing through them, and plug into pins, binding posts and pads. The 3D view opens where you were looking in 2D (or on the selected part), and leaving it keeps that spot. To stay smooth on phones it draws only when something changes, merges still parts into a few meshes, picks lighter settings on weaker devices and lowers the resolution if frames get slow. The 3D view uses three.js, which is in `vendor/`.
- **20 languages** with Arabic and Persian shown right to left, more through an optional Google Translate link, and light, dark and automatic themes.
- Works on phones, tablets and computers, with touch, mouse or keyboard.

## Privacy

There are no third-party fonts, trackers or accounts. Projects, progress and settings stay in `localStorage` under keys that start with `spark:`. Two things only happen if you ask for them:

- **Translating a lesson** uses your browser's built-in translator. If the browser has none, it asks first and then uses Google Translate.
- **The "more languages" list** opens the page through Google Translate.

## Files

- `index.html` is the app shell. `css/app.css` holds all the styles.
- `js/sim.js` is the circuit solver.
- `js/parts1–3.js` hold the parts: models, drawings and properties.
- `js/circuit.js` holds the shared helpers. `js/editor.js` is the canvas board.
- `js/lessons1–2.js` hold the lessons, and `js/check.js` checks the tasks.
- `js/info.js` is the parts guide.
- `js/app.js` is the pages and the user interface.
- `js/i18n.js` and `js/lang/*.js` hold the languages.
- `js/view3d.js` is the 3D view.

When you change a `.js` file, bump its `?v=` in `index.html` (and in `import('./view3d.js?v=…')` / `SL.LANG_V`).
