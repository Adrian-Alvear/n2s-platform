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

## Premium demos (/motion/world/gallery, /motion/world/glass)

All CC0. Downloaded 2026-12-14, only from the official pages below.

### gallery/ — Poly Haven textures and HDRI

Poly Haven licence: every asset is CC0 (https://polyhaven.com/license).

- `floor_*.webp`: **Smooth Concrete Floor** by Dimitrios Savva,
  https://polyhaven.com/a/smooth_concrete_floor (1k JPG: diffuse, normal GL, roughness).
- `wall_*.webp`: **Concrete Slab Wall** by Dimitrios Savva,
  https://polyhaven.com/a/concrete_slab_wall (1k JPG: diffuse, normal GL, roughness).
- `env.hdr`: **Concrete Tunnel** HDRI by Greg Zaal,
  https://polyhaven.com/a/concrete_tunnel (1k .hdr).

Changes: diffuse maps resized to 1024 px, normal and roughness maps to 512 px,
all re-encoded as WebP with sharp; the HDRI box-downsampled 2× to 512×256
(still Radiance RGBE). Six textures 142 KB, HDRI 512 KB.

### figure.glb — Quaternius Universal Animation Library

- **Model:** `UAL1_Standard.glb` (the mannequin and its animations) from
  **Universal Animation Library [Standard]** by Quaternius
- **Source:** https://quaternius.com/packs/universalanimationlibrary.html →
  the official download at https://quaternius.itch.io/universal-animation-library
- **Licence:** CC0 1.0, as stated on both pages and in the pack's `License.txt`.

Changes (gltf-transform 4, from a scratch folder): kept the `Idle_Loop` and
`Walk_Formal_Loop` clips (the pack has 43), rotation tracks only (plus the
pelvis translation), its materials removed (the demo uses its own mirror
material), `resample`, `weld`, `dedup`, `prune`, `quantize`, meshopt
compression (EXT_meshopt_compression). 7.6 MB → **199 KB**.

Total new assets for both demos: **~850 KB**. No sound (no CC0 track chosen).
