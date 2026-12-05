# Anatomy 3D

A real 3D human body for learning biology, built from the BodyParts3D anatomical database. It runs in the browser on phone, tablet and computer, with no install, no account and no tracking.

**Open it:** https://brknue.github.io/Claude/anatomy-3d/

## What is in it

**1,265 individually named parts**, every one tappable:

- **Skin & hair** (with a fat layer underneath)
- **Muscles:** 560+ muscles and muscle parts, including every face, chewing, eye, tongue, larynx, back, hand and foot muscle
- **Bones & teeth:** all 202 bones (every vertebra, rib, carpal, phalanx and sesamoid) and 28 teeth
- **Brain & nerves:** 111 brain parts (gyri, lobes, basal ganglia, thalamus, hippocampus, ventricles, brainstem, cerebellum…), plus:
  - spinal cord and spinal nerves
  - cranial nerves (optic, facial, trigeminal, vagus, hypoglossal, accessory)
  - plexuses, and all the major nerves of the arms, legs and trunk
- **Blood vessels:** the heart's great and coronary vessels, aorta, carotids, jugulars, iliac and renal vessels, portal vein, and limb arteries and veins
- **Organs:** heart (chambers, valves, papillary muscles), lungs by lobe, airways, liver by segment, stomach, intestines, pancreas, spleen, kidneys, bladder, reproductive organs, glands, eyes
- **Tendons, ligaments & cartilage:** Achilles tendons, iliotibial tracts, retinacula, interosseous membranes, intervertebral discs, costal cartilage

## Male and female

The **Male / Female** switch at the top of the Layers panel loads the other body; the choice is remembered, and `?sex=f` opens the female body directly.

There is no openly licensed, segmented 3D scan of a whole female body to build from, so the female body is **derived from the BodyParts3D male, then modelled** (`tools/female.py`):

- The skeleton and everything attached to it are warped with a thin-plate spline: a wider, lower pelvis with the legs angled in from the wider hips, narrower shoulders and rib cage, a slightly smaller skull, and about 6 % less height.
- The skin is reshaped (breasts, wider hips, rounder buttocks, a narrower waist, softer chest contours), with nipples and areolae, pubic hair and longer head hair added.
- The male genitals are replaced by a sculpted vulva (mons pubis, labia majora).
- New, modelled organs: uterus and cervix, vagina, ovaries, uterine tubes with fimbriae, ovarian and round ligaments, clitoris with crura, vestibular bulbs, labia minora, mammary glands with lactiferous ducts, and the ovarian and uterine vessels.

These shapes follow textbook anatomy and proportions, but they are approximations, not scanned anatomy.

## Features

- **Layers** with on/off and opacity, **peel** from the outside in, and **cross-sections** (sagittal, coronal, transverse).
- **X-ray** view.
- **Explore:** open any organ or region (brain, heart, lungs, skull, spine, hand…). The rest of the body disappears and you see a list of all its parts, grouped by section:
  - hide a section to see inside (for example the cortex, revealing the deep brain)
  - **pull the parts apart** with a slider
  - switch between left, right or both sides
- **Tap any part** to highlight it and see its full name, layer, group and a short fact.
- **Search** across all parts in five languages: English, Español, Français, Deutsch, 中文. Names keep their qualifiers ("distal phalanx, index finger", "long head", "segment IV").
- Light and dark mode, shared with plain.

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

More keys: X x-ray, D dark mode, I isolate, F focus, E explore the selected part's organ, A show all, 1–8 layers, Esc.

## Look

- **One seamless skin:** the BodyParts3D skin is a patchwork of separate pieces with gaps and overlaps. The build (`tools/remesh.py`) rebuilds it as one closed, smooth surface: the patches are voxelised at 1 mm, the outside is found by looking in from 26 directions, small gaps are closed (more strongly where arm meets trunk, less at the fingers, toes and face, so their detail stays), and a new mesh is made with marching cubes, smoothed and simplified. Small pits left where the arms pressed against the trunk in the original scan are filled, and the faint slice steps of the scan are ironed out. The female body is shaped on this clean surface.
- **Realistic skin shading:** light scatters under the skin (soft, warm terminators and reddish shadow edges), with fine pores, faint mottling and freckles, warmer creases and slightly glossier lips. Hair has strand texture and the double highlight of real hair.
- **Real-time soft shadows** from the main light (the arms on the torso, the chin on the neck). The shadow map is only redrawn when something changes, so turning the model costs nothing extra.
- **Baked ambient occlusion:** soft shadowing in every crease, computed per vertex in the build with ray casting, so it costs nothing at runtime.
- **Procedural surface detail** that fades in smoothly as you zoom: muscle fibres run along each muscle's own long axis, plus porous bone, fine skin texture and moist, glossy organs.
- **An anatomical colour palette:** arteries red, veins blue (with pulmonary vessels the other way round), dark red heart muscle, brown-red liver and so on.
- **A studio backdrop** with a soft contact shadow under the body.
- **Selection:** a glowing rim and a floating name label with a leader line. On desktop, hovering also makes parts glow.

## Performance

- Each layer is one merged mesh, about 8 draw calls in total. Hiding, highlighting and pulling apart run on the GPU through a per-part state texture.
- Picking is done on the GPU too: part IDs are rendered and one pixel is read.
- The page only redraws when something changes. When the skin is opaque, nothing under it is drawn.
- Computers load about 1.5M triangles (about 10 MB). Phones and tablets load a 0.65M-triangle version (about 4.6 MB); the "High detail" button switches between them.

## Data and licences

- **BodyParts3D**, © The Database Center for Life Science (DBCLS):
  - Version 4.0 meshes, as simplified in [brknue/learning](https://github.com/brknue/learning), are under **CC BY 4.0**. These are the bones, muscles, organs, heart and brain.
  - Version 3.0 meshes, from the [BodyParts3D GitHub mirror](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D), are under **CC BY-SA 2.1 Japan**. These are the skin, hair, lungs, eyes, teeth, gums, face and abdominal muscles, trunk vessels, tendons, cartilage, discs and extra brain parts. They were warped onto the v4 skeleton with a thin-plate spline fitted to 606 bone landmarks (about 1 mm mean fit error).
  - Under ShareAlike, the model data in `data/` is shared under CC BY-SA 2.1 JP.
  - Cite: Mitsuhashi N. et al., *BodyParts3D: 3D structure database for anatomical concepts*, Nucleic Acids Res. 2009;37:D782–5.
- **Drawn by this project:** peripheral nerves, the spinal cord, limb vessels, the abdominal aorta and vena cava, the fat layer, and all the female-specific shapes (see above). They are routed along the real bones and skin, so they are close approximations rather than scanned anatomy.
- **three.js** r160, MIT licence (`vendor/three/LICENSE`).

## Files

- `index.html` — the viewer
- `names.js` — names of all parts and groups in 5 languages, plus name qualifiers
- `facts.js` — short facts in 5 languages
- `data/body.bin.gz`, `data/body-lite.bin.gz` — the male model (quantised meshes plus part list)
- `data/body-f.bin.gz`, `data/body-f-lite.bin.gz` — the female model
- `tools/` — the Python build scripts that produced `data/` (`female.py` derives the female body, `remesh.py` rebuilds the skin) (needs `numpy scipy scikit-image trimesh fast-simplification embreex networkx`, plus checkouts of the learning repo and the BodyParts3D mirror)
- `vendor/three/` — three.js
