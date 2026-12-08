# Performance — public site

Measured 2026-12-08 on branch `v2-polish`, production build (`next build` +
`next start`), never `next dev`.

## Method

- **Probe:** `scripts/perf-probe.cjs`. Headless Chromium (Playwright) loads
  the page, waits 4 s for the intro, then scrolls top to bottom with real
  wheel input (so Lenis handles it as it would for a person) while a
  `requestAnimationFrame` probe records every frame. Long tasks come from
  `PerformanceObserver('longtask')`, LCP from `largest-contentful-paint`, JS
  weight from resource timing. Median of 3 runs per row.
- **Desktop:** 1440×900, devicePixelRatio 1.5.
  **Phone:** 390×844, DPR 3, touch, **4× CPU throttle** (CDP).
- **GPU:** the real one, an NVIDIA T1200 Laptop GPU (Chromium → ANGLE →
  Mesa D3D12 under WSL2), not a software renderer. The phone profile throttles
  the CPU only, so its GPU is still this laptop's.
- **Frame → GPU done** (diagnostic, `GPU_FINISH=1`): after each frame,
  `gl.finish()` and time from frame start until the GPU has finished. It
  perturbs the pipeline, so it is measured in separate runs.
- Long tasks were broken down with Chrome traces (CDP `Tracing`) and every
  shader program link was logged with its three.js cache key. Those scripts
  were one-offs, not committed.

```bash
npm run build && npx next start -p 3300
PLAYWRIGHT_CORE=…/playwright-core node scripts/perf-probe.cjs http://127.0.0.1:3300 out.json 3
```

## Before / after

Home page (`/`), while scrolling top to bottom:

| | Desktop before | Desktop after | Phone before | Phone after |
|---|---:|---:|---:|---:|
| Average FPS | 54.6 | **59.7** | 56.8 | **58.9** |
| p95 frame time | 16.8 ms | **16.7 ms** | 16.8 ms | **16.8 ms** |
| Worst frame | 817 ms | **67 ms** | 883 ms | **183 ms**¹ |
| Long tasks during scroll (>50 ms) | 2 (longest 829 ms) | **0** | 2 (longest 869 ms) | **1 (62 ms)** |
| Total blocking time, scroll | 813 ms | **0** | 879 ms | **12 ms** |
| Total blocking time, load | 1330 ms | **93 ms** | 2060 ms | **822 ms** |
| Frame → GPU done, avg / p95 | 3.7 / 2.6 ms | 1.6 / 2.4 ms | 11.4 / 27.9 ms | **7.5 / 11.6 ms** |
| LCP | 84 ms | 80 ms | 160 ms | 164 ms |
| JS, home (transferred / decoded) | 530 / 1762 KB | 531 / 1764 KB | same | same |

¹ A single dropped-frame gap in one of three runs; there is no long task
behind it. The GPU-diagnostic runs, measured separately, show a worst frame of
50 ms.

`/work` and `/work/launches` (no 3D) were already smooth and stay so:

| | Desktop before | Desktop after | Phone before | Phone after |
|---|---:|---:|---:|---:|
| `/work` FPS · long tasks in scroll · LCP | 60 · 0 · 92 ms | 60 · 0 · 100 ms | 60 · 0 · 144 ms | 60 · 0 · 252 ms² |
| `/work/launches` FPS · worst frame · LCP | 54.5 · 317 ms · 80 ms | **60 · 17 ms** · 88 ms | 56.9 · 167 ms · 132 ms | **60 · 17 ms** · 148 ms |
| JS (transferred) | 162 KB | 162 KB | 162 KB | 162 KB |

² Run-to-run noise on localhost: the page and its JS did not change.

**Targets:** desktop ≥ 55 fps and p95 ≤ 20 ms while scrolling the home page
are met (59.7 fps, 16.7 ms). On the phone profile, no long task over 100 ms
happens during scroll (the longest is 62 ms, in one run of three).

## What was actually slow

The frame rate was never the problem on this hardware. Each frame costs
~2.5 ms of GPU time on desktop. **The lag was freezes:** the page stopped dead
for up to a second at a time, all from shader compilation:

1. **~1.2 s freeze as the film started.** Every glass shader (three.js
   `MeshPhysicalMaterial` with transmission, ~100 KB of GLSL each) was
   compiled and linked synchronously on its first draw.
2. **~0.85 s freeze halfway down the scroll**, at the moment the shards
   assemble and the crystal mark first appears. The mark's material had never
   been drawn, so it compiled then, mid-scroll.
3. **Every glass material compiled twice.** drei's `MeshTransmissionMaterial`
   adds `USE_TRANSMISSION` to its defines inside `onBeforeCompile`, which
   changes three's program cache key after the first compile. So even
   pre-compiling naively still left the real program to compile on first
   draw.
4. **The driver finishes compiling at first draw**, per render-target format
   (pipeline state). Even a pre-linked program stalled ~0.8 s on its first
   real draw.
5. **~1.2 s during load: a throwaway WebGL context** created only to check
   whether WebGL exists. Creating it woke the GPU process synchronously, in
   the middle of hydration.
6. **Hidden glass still rendered offscreen every frame.** The mark was hidden
   via its mesh, but drei only skips its transmission pass when the
   *material* is invisible. Its 1280 px, 8-sample offscreen pass ran on
   every frame from the top of the page, as did the shards' 512 px pass after
   they had dissolved.

## What changed (`components/film/`)

- **Shader warm-up before the first frame** (`FilmCanvas.tsx`,
  `ShaderWarmup`). The canvas holds still (`frameloop="never"`) while it:
  - compiles every scene program in parallel, off the main thread
    (`KHR_parallel_shader_compile` via `renderer.compileAsync`). It runs
    twice to reach drei's real variant;
  - draws every mesh once, hidden ones included, into a 1×1 target in the
    composer's format (half float, 4× MSAA), so the driver finishes its work
    at load;
  - does the same for the post-processing passes' materials (bloom, tone
    mapping, vignette, grain), collected from the composer;
  - waits on a GPU fence, polled without blocking, with a 5 s failsafe.

  Cost: the intro starts ~1.5 s after the canvas mounts instead of
  stuttering through it.
- **No throwaway WebGL context** (`FilmBackdrop.tsx`). Support is checked
  via `WebGL2RenderingContext in window`. If the real context fails, the
  existing error boundary drops the film. The film mounts on
  `requestIdleCallback` (timeout 600 ms) instead of a fixed 250 ms timer.
- **`checkShaderErrors` off in production.** Its synchronous link-status
  query only adds stalls.
- **Hidden glass is hidden via its material** (`Shards.tsx`), so drei skips
  its offscreen pass. The 1100 tile matrices are not recomputed once the
  tiles have dissolved into the mark.
- **Scene setup split** (`prepareShards`). Building the mark and its tile
  targets runs in its own task before the scene mounts: two ~150 ms tasks on
  the throttled phone instead of one ~300 ms one.

Nothing about the look changed: same materials, shard count, post-processing,
DPR cap, Lenis settings and timings. The before/after screenshots
(`shots/perf/`, gitignored) of the hero, mid-film and mark, at desktop and
phone in dark and light OS, match. The only differences are the
time-dependent tumble and sway phase.

## Checked and left alone (the measurements didn't point at them)

- **devicePixelRatio:** already capped, `dpr={[1, 1.5]}`.
- **Draw calls:** the 1100 shards are one `InstancedMesh`.
- **Scroll handler:** Lenis's `measureChapter` reads section rects once per
  frame and writes nothing, so there is no layout thrash (~14 ms in total
  over a whole scroll).
- **React re-renders on scroll:** none. Scroll state lives in a plain module
  object (`film.ts`), read in `useFrame`.
- **`backdrop-filter`:** only on four small home cards. Composite cost
  didn't show in the traces.
- **three.js up front:** it already loads by dynamic import after the page
  is interactive. Evaluating it is the largest load task left on the phone
  profile (~340 ms at 4× throttle). That is the library's single module, and
  it happens before the film appears, not during scroll.

## If it still lags on a slower machine

The remaining per-frame cost is the glass itself: two transmission passes,
the 1280 px mark buffer with 8 samples, and 4× MSAA in the composer. On a
weak GPU, the levers are, in order of how little they show:

1. Composer `multisampling` 4 → 2.
2. The mark's transmission `resolution` 1280 → 1024 and `samples` 8 → 6.
3. Fewer shards on phones (1100 → ~700).

Each one changes the look slightly (edge smoothness, refraction sharpness,
density), so none is applied. They are Adrian's call.

---

# Static mode (2026-12-08, later the same day)

Adrian tried the film build on his Windows machine and found it still not
smooth, so all motion on the public site is now switched off:
`HERO_MODE = "static"` in `lib/site.ts`, which sets `SITE_MOTION = false`.

- **No WebGL.** The film code stays in `components/film/` but isn't mounted.
  Every motion backdrop is a lazy chunk declared in
  `components/site/motion-backdrops.tsx`, so three.js, `@react-three/*`,
  postprocessing and Lenis are not downloaded on any public route. That was
  checked by scanning each route's chunks and in a real browser: no canvas,
  no Lenis.
- **Native scroll.** Lenis isn't loaded, and `scroll-behavior` is `auto`.
- **Nothing animates.** `data-motion="off"` on the site layout (and on the
  404 page, which sits outside the layout):
  - stops every CSS animation;
  - limits transitions to colour and opacity on hover;
  - drops the hover lifts and arrow nudges;
  - freezes the drifting atmosphere.

  `Reveal` leaves content exactly as the server rendered it, and the link to
  the hub is a plain navigation. In the browser, `document.getAnimations()`
  is empty on every route and nothing is at opacity 0 at load.
- **Hero:** same type, colours and dark background. The N2S mark
  (`public/brand/n2s-mark-light.webp`, 16 KB, a transparent version derived
  from `design/brand/n2s-icon-bw.png`) sits where the crystal mark formed, on
  wide screens only.
- **To turn the film back on:** set `HERO_MODE` back to `"film"`.

Same method as above (median of 3 runs, production build). "Film" is the
optimised film build measured earlier today.

| Home page | Desktop film | Desktop static | Phone film | Phone static |
|---|---:|---:|---:|---:|
| JS transferred | 531 KB | **154 KB** | 531 KB | **154 KB** |
| JS decoded | 1764 KB | **494 KB** | 1764 KB | **494 KB** |
| Average FPS while scrolling | 59.7 | **60.0** | 58.9 | 59.1 |
| p95 frame time | 16.7 ms | 16.7 ms | 16.8 ms | 16.8 ms |
| Worst frame | 67 ms | **17 ms** | 183 ms | **83 ms** |
| Long tasks during scroll | 0 | 0 | 1 (62 ms) | **0** |
| Long tasks during load | 3 | **0** | 8 | **2** |
| Total blocking time, load | 93 ms | **0** | 822 ms | **108 ms** |
| LCP | 80 ms | 108 ms | 164 ms | 176 ms |
| WebGL canvas | yes | **no** | yes | **no** |

`/work` and `/work/launches` load the same 154 KB of JS as the home page now
does. They scroll at 60 fps with no long tasks; the phone profile still has
one ~95 ms load task, which is React hydrating.

The LCP differences are run-to-run noise on localhost: the largest element is
the headline text either way.

Screenshots of every public route (desktop 1440×900 and phone 390×844, light
and dark OS) are in `shots/static/` (gitignored).
