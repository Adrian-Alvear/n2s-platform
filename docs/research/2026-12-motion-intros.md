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
