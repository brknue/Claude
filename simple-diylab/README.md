# Simple DIYLab

A plain, black-and-white version of [DIYLab](../diylab/). Same circuit simulator, the same 77 lessons and 56 parts, but no colours, pictures or decorations: schematic symbols only, plain text pages and plain buttons.

Open: https://brknue.github.io/Claude/simple-diylab/

- **Lessons**: one list, each lesson with its text, a live schematic, tasks that tick themselves off (`[x]`), the maths and a quick check.
- **Workbench**: type a part name to add it, tap a part to rename it and change its values, drag from a pin to draw a wire, find parts on the board by name. Save projects in the browser, download or open `.diylab.json` files (the same format as DIYLab).
- **Parts**: what every part is, how it works, where it is used, formula, pins and a live demo.
- **Code**: program the microcontroller in a plain text box with a serial monitor.
- English and German, light and dark.

Runs in the browser on phones, tablets and computers; no server, fonts or trackers.

## Files

- `index.html`, `style.css`, `js/app.js`: the simple interface
- `js/sim.js`, `parts.js`, `mcu.js`, `draw.js`, `view.js`, `lessons.js`, `lessons2.js`, `info.js`: copies of the DIYLab engine and content
