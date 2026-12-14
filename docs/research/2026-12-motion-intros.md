# Motion intros for /motion/kinetic — research notes (2026-12-10)

Gathered by AXA's research agents for Adrian's round 13+ on the kinetic stage.
Several points come from the agents' own knowledge rather than fetched pages; those are marked (unverified).

## Direction (Adrian)
- Keep the K7 layout: project block (0X / 07, big name, description, Prev/Next/OPEN) vertically centred middle-left; stage on the right.
- Favourites from round 13: K14 "assemble" and K12 "car". A screenshot alone isn't enough: show the app actually working.

## What strong portfolios do
- Muted autoplay loop of the product in use (3–8 s), poster first, plays when in view (e.g. Dennis Snellenberg; Awwwards "video hover" patterns).
- Video mapped onto a WebGL/3D surface: Stas Bondar '25, Codrops breakdown
  https://tympanus.net/codrops/2025/03/25/stas-bondar-25-the-code-techniques-behind-a-next-level-portfolio/
  Pitfalls reported: keep one persistent <video> element (removing it kills the texture); first frame can be black, show an image texture until playback starts.
- Studio 3D scenes (Bruno Simon's drivable car world, Lusion, Active Theory) put the project inside a world rather than a flat image (unverified per-project details).
- Top recommendation: parts assemble into a device, then its screen plays a 4–8 s loop of the project. The car carrying that same device is a second entrance at low extra cost. A scrubbable still sequence is the reduced-motion / no-WebGL fallback.

## Making K14 / K12 feel premium (mostly unverified rules of thumb)
- Springs (@react-spring/three or maath damp), 80–120 ms stagger per part, ease-out-back / underdamped settle, 600–900 ms per part; parts arrive on different axes with a small rotation that straightens on landing; tiny squash on the last "click".
- Camera: slow 10–15° dolly/orbit across the sequence, small push-in at screen-on.
- drei Environment preset + ContactShadows (or a baked blob shadow under the car); matte clay/toon materials (roughness ~0.8) hide low-poly.
- Screen power-on: emissive ramp 0→~2 with a two-step flicker, then a uReveal wipe/scanline mask over the video texture; selective Bloom (luminanceThreshold 1) only on the screen, or a fake additive glow.
- Car: drive along a CatmullRom curve with easing, body roll and suspension bounce on braking, wheels spin from distance travelled, a few dust sprites, damped camera follow easing to a hero angle; screen on a flatbed/billboard lights up when parked.
- Sound optional, only after a user gesture.
- Models: build the device from drei RoundedBox parts (named parts, fastest). CC0 car: Kenney Car Kit / Toy Car Kit (https://kenney-assets.itch.io/car-kit, CC0, credit optional). Quaternius packs are CC0 but may need conversion. Run GLBs through `npx gltfjsx --transform`.
- Phone budget: < 50–100k tris total (car/device < 10k each), textures ≤ 1024 px, dpr [1, 1.75], frameloop "demand" + invalidate(), at most Bloom as postprocessing, 1–2 lights + env map, no real-time shadow maps, lazy canvas with poster.
- Other playful entrances: conveyor + scanner, drone dropping a card that unfolds, crane lowering the screen, claw machine, cartridge into a console.

## App clips: record, encode, play
- Record: Playwright, fixed 1280x720 viewport, deviceScaleFactor 2. Best quality = deterministic frames (page.clock to step time, screenshot per frame) then ffmpeg. Playwright recordVideo is low quality; page.screencast with explicit size/fps is OK. Fake cursor = injected DOM arrow moved with page.mouse.move(..., {steps}).
- TUI apps: vhs (charmbracelet) .tape files, or ttyd + Playwright.
- Loop seamlessly: end state = start state, or xfade tail into head.
- Encode (no audio, -an), ~300–800 KB per 6 s:
  - AV1:  ffmpeg -i in.mp4 -an -c:v libsvtav1 -crf 38 -preset 5 -g 60 -pix_fmt yuv420p out-av1.mp4
  - VP9:  two-pass libvpx-vp9 -b:v 0 -crf 36 -row-mt 1
  - H.264 fallback: -c:v libx264 -crf 25 -preset slow -profile:v high -pix_fmt yuv420p -movflags +faststart
  - Poster: ffmpeg -i in.mp4 -frames:v 1 -vf scale=1280:-2 poster.webp
- Playback: <video muted loop playsinline preload="none" poster>, set video.muted = true as a property in React; play only the active project's clip, IntersectionObserver play/pause, pause on document.hidden, catch play() rejection (iOS low power) and keep the poster, skip on navigator.connection.saveData, reduced motion = poster only.
- R3F: drei useVideoTexture; colorSpace SRGB, generateMipmaps false, minFilter Linear, toneMapped={false} on the screen material; ≤ 1280x720; preload the next clip and wait for canplay, swap material.map without remounting the mesh, dispose old texture/video; share one <video> between DOM and texture.
- Cloudflare: Workers static assets in public/ (≤ 25 MiB per file); fingerprinted names + immutable cache headers; R2 only if clips grow large; Stream is overkill.

## Second pass (pages actually fetched; WebGL sites expose little, so studio/product details are partly unverified)
- Stas Bondar '25 (Codrops + Awwwards case study): thumbnails are Three.js planes with an 8x8 Bayer dither shader, GSAP tweens uHover 0->1 in 0.4 s; click = Barba + GSAP Flip morph into the case hero (1.3 s, power3.inOut); scroll velocity (uScrollSpeed) drives a displacement warp. Each case page re-creates a technique from that client's real project (cloud sim, SVG morph): the stage is a miniature of what the work does.
- Stefan Vitasovic '25 (Codrops): title split into masked characters, 0.025 s stagger, expo-out; project videos as WebGL textures under one LED-overlay + grain shader that unifies all projects; between projects a noise displacement along x plus a vertex-shader bend, which also hides the next video's load; mobile drops WebGL for plain video. Stack: Next.js, R3F, Cloudflare R2.
- Haoqi.design (Codrops): images "develop" from photographic negative to full colour over 0.8 s on entering view (skipped with reduced motion); hover splits the card into grid cells with growing squares; one dot-matrix radial mask reused for loading, route changes and menu.
- Unseen Studio (Codrops 2026 + Awwwards): each page is its own Three.js scene rendered to a render target, a transition pass blends two scenes (a "dive under water"); projects sit beyond fog along Z and travel toward the camera with scroll.
- Igloo Inc (Awwwards SOTY 2024): each project is its own procedurally generated ice-encased object; scene transitions blend chromatic aberration, displacement and frost.
- Basement (R3F/Next): a custom 64-colour dithering shader gives each project its own look.
- Weisdevice (Codrops): 3D desk, monitor plays a 15 s low-res video texture; render loop paused when not needed.
- OPTIKKA (Codrops): scroll-scrubbed video stutters on mobile; they switched to WebP frame sequences on a canvas, preloading ahead.
- Product sites (Cursor, Raycast, Stripe; inferred from page text): real UI rebuilt in HTML/SVG driven by a timeline ("advances on a shared clock", "scrub to read") instead of video; crisp and light. Use real clips for proof, code-built overlays (cursor, callouts, status chips) for polish.

## Third pass: World mode, premium vs childish (2026-12-14)
Feedback: the hex island + Kenney robot World mode (/motion/world on axa/guide) "looks childish". References (Codrops/Awwwards pages fetched; others unverified):
- Brice Deguigne '26 (https://tympanus.net/codrops/?p=126514): dark brutalist room, pillars, wet reflective floor, fog, light shafts, dust; Blender room with Cycles-baked lightmaps (.glb + WebP); three.js WebGPU/TSL + R3F; grain, chromatic aberration, vignette, bloom; low-res floor reflection; projects as ~120k-point particle shapes; 4 GPU quality tiers; ~3 MB first load; scripted intro (wireframe wave -> textured room).
- Shader.se (Codrops 2026-05-19): scroll-driven scenes, camera zooms into a real monitor mesh or a shaped mask reveals the next scene; UI rendered in-canvas so it gets post-processing; shadow DOM keeps real markup for crawlers/screen readers.
- 6G Studio (Codrops 2026-12-04): one stylised glass/mirror humanoid (Meshy + Blender rig) whose surface reflects the passing project cards (cube map); one accent (#FF295E) on black; one typeface never distorted; exits faster than entrances; music slows in "zero gravity" mode.
- "More Than a Portfolio" (Codrops 2026-04-28): small astronaut with 4 crossfaded states tied to snap-scroll beats; scroll maps to an authored camera path; sound off by default, lowpass muffle when a project opens.
- Noomo ValenTime (Awwwards case study): continuous Blender-authored camera path island to island, one hero material tested 12+ times, soft easing and focal distance.
- Lando Norris (OFF+BRAND): two-colour palette (#D2FF00 on #111112), one big hero idea. Igloo Inc (abeto): slate/grey-blue palette, infinite scroll.
- "Sketching the Impossible" (Codrops 2026-06-11): walkable corridor with doors, camera glances toward doors and flies through; baked tint instead of live shadows.
Rules that separate premium from childish: one accent on a near-monochrome base; hero materials with a point of view (glass, mirror, concrete, gold) instead of toy plastic; minimal slow figure motion with few states; authored camera path, soft easing, no free chase cam; few props, fog and negative space; one grown-up typeface; project screens lighting the scene / reflected in surfaces; motion rules (exits faster, ordered); sound off by default, one track, filtered on state change, no bleeps; baked light and quality tiers.
Assets: Poly Haven HDRIs/textures/models are CC0 (polyhaven.com/license); Kenney CC0; Quaternius CC0 or QAL; Mixamo royalty-free in projects but no raw redistribution (check Adobe terms); Ready Player Me shut down 2026-01-31; Sketchfab per-model licences (check BY/NC).
