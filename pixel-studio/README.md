# Pixel Studio

A pixel-art and animation editor in one HTML file. Open `index.html` (or https://brknue.github.io/Claude/pixel-studio/) on an iPad, phone or computer.

## Studio tab
- Big canvas that fills the screen: pinch to zoom, two fingers to move, ✋ hand tool, Ctrl + mouse wheel, − / + buttons, Fit. **⛶ Focus** (key F) hides the bars for the biggest canvas. ▶ plays the animation on the big canvas (tap it to stop). Tap with two fingers to undo. With an Apple Pencil, one finger moves the canvas. The page itself never zooms on iPad (pinch and double-tap only act on the canvas).
- Canvas dialog (**New**): format (square, 4:3, 16:9, 3:4, 9:16 or custom) and size from 32 up to 512 px; default is 64 × 64. "Resize this drawing" keeps your pixels, centred.
- Pencil, eraser, fill, colour picker, line, rectangle and ellipse (outline or filled), brush sizes 1–8, mirror drawing, flip, clear.
- Animation: add, duplicate, reorder and delete frames, onion skin, live preview at 1–24 fps.
- Undo / redo, keyboard shortcuts (B, E, G, I, L, R, O, H, M, 0, + / −, Ctrl+Z / Ctrl+Y, `,` and `.`).
- Export: PNG of a frame, sprite sheet, animated GIF (own encoder, transparent background, loops) or every frame as PNG.
- Autosaves in this browser (`localStorage` keys starting with `pixelstudio.`).

## Online tab
- **Start a party** → you get a 6-character code and a link (`…/pixel-studio/#party=CODE`). Share it with the Share button (AirDrop, Messages …) or let friends type the code under **Join**. Up to 8 people.
- Everyone draws on the same frames live and sees the others' pointers. Each person undoes only their own strokes. Frame changes, speed and **Canvas** size apply to everyone.
- The connection reconnects by itself (e.g. after the iPad was asleep) and re-syncs; drawing made while offline is sent afterwards.
- How it works: a free public MQTT relay (EMQX, HiveMQ or Eclipse Mosquitto, over secure WebSocket). Every message is AES-GCM encrypted with a key derived from the party code (PBKDF2), so the relay sees only encrypted data — but it does see your IP address. Nothing is sent before you start or join a party. The lobby says this too.

## My animations
- **Save → Save to My animations** keeps a copy privately on this device (IndexedDB database `pixelstudio`). Nobody else sees it; each party member saves their own copy. From the list you can open it in Studio, start a party with it, download it or delete it.
- **Save → Download file** gives a `.pixel.json` you can open again with **Open**.

No external scripts or fonts.
