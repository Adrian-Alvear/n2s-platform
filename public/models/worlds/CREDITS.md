# World demo assets (/motion/worlds/*)

- `inter-tight-300.ttf`, `inter-tight-500.ttf` — static Light and Medium
  instances of Inter Tight, cut from `app/fonts/inter-tight-latin-wght-normal.woff2`
  with fontTools `varLib.instancer` so the 3D type (troika) can read them.
  Inter Tight © The Inter Project Authors, SIL Open Font License 1.1
  (`app/fonts/LICENSE-InterTight.txt`).

## Night Studio Desk (/motion/worlds/desk)

All from Poly Haven, licensed CC0 (https://polyhaven.com/license), downloaded
from polyhaven.com on 2026-12-14. Textures re-encoded smaller (512 px, the
walnut colour map 1024 px); geometry unchanged; texture paths in the glTF
renamed to match. The lamp's orange paint is replaced in code by matte black.

- `lamp/` — "Desk Lamp Arm 01", https://polyhaven.com/a/desk_lamp_arm_01
  (modelling and texturing Kuutti Siitonen, rigging Yann Kervran). CC0.
- `plant/` — "Potted Plant 04", https://polyhaven.com/a/potted_plant_04
  (James Ray Cock). CC0.
- `desk/walnut_*.jpg` — "Black Walnut Veneer 01",
  https://polyhaven.com/a/black_walnut_veneer_01 (Jenelle van Heerden). CC0.

Added for the polished desk (downloaded 2026-12-14, same terms; 1k glTF,
textures re-encoded to 512 px, geometry unchanged):

- `notebook/` — "Binder Notebook", https://polyhaven.com/a/binder_notebook
  (Poly Haven, CC0). Only the closed notebook is shown.
- `stationery/` — "Stationery Supplies", https://polyhaven.com/a/stationery_supplies
  (Poly Haven, CC0). The pencil cup, the pen and two pencils are shown.
- `wall/painted_plaster_wall_*.jpg` — "Painted Plaster Wall",
  https://polyhaven.com/a/painted_plaster_wall (Poly Haven, CC0).

The monitor, cable, keyboard, mug, coaster, window, blinds, city glow, dust,
desk frame and room are procedural geometry or canvas textures.

## Sound (Night Studio Desk, off by default)

From freesound.org, licensed CC0 1.0
(https://creativecommons.org/publicdomain/zero/1.0/), downloaded 2026-12-14
as freesound's MP3 previews:

- `sound/lamp-switch.mp3` — "Desk lamp switch" by jsbarrett,
  https://freesound.org/people/jsbarrett/sounds/395125/ (CC0).
- `sound/room-tone.mp3` — "Room tone, house, night." by Lublb,
  https://freesound.org/people/Lublb/sounds/656629/ (CC0).
