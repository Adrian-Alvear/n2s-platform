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

The monitor, keyboard, desk frame and room are procedural geometry.
