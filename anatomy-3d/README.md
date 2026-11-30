# Anatomy 3D

A layered 3D human body for learning biology. Runs in the browser on phone, tablet and computer — no install, no account, no tracking.

**Open it:** https://brknue.github.io/Claude/anatomy-3d/

## What you can do

- **9 layers:** skin, fat, muscles, tendons & ligaments, blood vessels, nervous system, organs, joints & cartilage, bones. Each has an on/off button and an opacity slider.
- **Peel** layers away from the outside in, or cut the body with a **cross-section** (sagittal, coronal, transverse).
- **X-ray** view: every structure becomes a see-through glowing outline; you can still tap what is inside.
- **Tap anything** to highlight it and see its name, Latin name, layer, side and a short fact. Focus, hide, isolate, show all, undo.
- **Search** about 125 named structures (24 vertebrae, 24 ribs, ~33 muscles, arteries, veins, brain and nerves, heart, lungs, gut, kidneys, knee menisci…).
- **5 languages:** English, Español, Français, Deutsch, 中文. Light and dark mode (shared with plain).

## Gestures

| | Touch | Mouse / keyboard |
|---|---|---|
| Turn | one finger | left drag, arrow keys |
| Zoom toward a point | pinch | wheel |
| Pan | two fingers | right drag |
| Select | tap | click |
| Fly to a part | double-tap | double-click |
| Reset view | double-tap empty space | R |
| Hide a part | long-press | Shift+click, H |
| Undo hide | two-finger tap | Ctrl+Z |

More keys: X x-ray, D dark mode, I isolate, F focus, A show all, 1–9 toggle layers, Esc deselect.

## How it is made

Everything is generated in code when the page loads (signed distance fields meshed with surface nets, plus swept tubes for vessels, nerves and small bones), so the model is a clean teaching model, not a medical scan. It only redraws when something changes and uses a lighter mesh on phones and tablets.

## Files

- `index.html` — the whole app (markup, styles, model and interface)
- `vendor/three/` — [three.js](https://threejs.org/) r160 (MIT, see `vendor/three/LICENSE`), bundled so the page makes no third-party requests
