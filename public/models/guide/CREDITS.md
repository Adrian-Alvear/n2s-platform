# Guide model credits

## robot.glb

- **Model:** `character-robot.glb` from **Mini Characters (2.0)** by Kenney
- **Source:** https://kenney.nl/assets/mini-characters (official Kenney page, downloaded 2026-12-10)
- **Licence:** Creative Commons Zero (CC0 1.0), as stated on the page and in the
  pack's `License.txt`: http://creativecommons.org/publicdomain/zero/1.0/
  Credit is optional; we credit Kenney (www.kenney.nl) anyway.

### Changes

Processed with gltf-transform 4 (`@gltf-transform/core` + `functions`, run from
a scratch folder, not a project dependency):

- kept only the clips the guide uses: `idle`, `walk`, `sprint`, `emote-yes`,
  `interact-right` (the pack has 32);
- the pack's shared `Textures/colormap.png` (10 KB) embedded in the GLB;
- `resample`, `weld`, `dedup`, `prune`, `quantize` (KHR_mesh_quantization).

264 KB + 10 KB texture → **130 KB** single file. The wave is code (the right
arm is posed in `app/motion/guide/world.tsx`), not a clip from the pack.

## World mode (/motion/world)

Uses the same `robot.glb`; no other model files. Everything else in the
world (hex island, kiosks, truck, laptop, cabin, lighthouse, crystals) is
built in code from three.js primitives. Total model download: 130 KB.
