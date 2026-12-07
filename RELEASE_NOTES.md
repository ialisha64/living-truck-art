# Living Truck Art — Release Notes

**Release:** Audited preview build, frozen 2026-12-08
**Status:** Approved for preview / staged deployment. Not yet verified on real GPU, phone or headset hardware (see *Pending real-hardware tests*).
**Stack:** React 19, three.js r187, React Three Fiber 9, drei 10, Vite 8

All test results below come from an automated browser test environment: headless Chrome on Windows with **software-rendered WebGL (SwiftShader)**, plus an **emulated** WebXR headset. None of them were run on real graphics hardware, a phone or an XR headset.

---

## Features

### Living Artwork: six truck-art motifs
An interactive, procedurally built 3D flower in the style of Pakistani truck art. You can rotate it, zoom in and out, and view it fullscreen.

| Motif | Theme |
|---|---|
| Gul | Classic Bloom |
| Mor | Peacock Plumage |
| Chamak | Reflective Mosaic |
| Kanwal | Sunset Lotus |
| Zanjeer | Midnight & Gold |
| Shairi | Emerald Verse |

Each motif has its own petal silhouette and colour palette. The artwork is built from layered enamel petals, gold rings and frames, iridescent "chamak" inlays, beads and ornament rings. It also includes particles (gold dust, glow particles, chase lights, flow trails), bloom post-processing, and a "bloom-in" animation that plays when the structure changes.

### Three visual modes
**Traditional**, **Neon Heritage** and **Royal Gold**. Each mode changes the lighting colours, rim glow, saturation, bloom and exposure, and the artwork eases smoothly from one mode to the next.

### Pattern Studio
- Generative designs from six motif families: Gul, Mor, Kanwal, Chamak, Zanjeer and Shahkar.
- **Generate New Art**, seeds that reproduce the same design exactly, **Randomize**, and **Reset** to each family's signature design.
- Live sliders for form and complexity, symmetry, a choice of colour palettes, and custom colour editing.
- **Library:**
  - Save named designs in browser storage, then reload or delete them. Saved designs persist across reloads.
  - **Export** a design as a JSON file and **import** it again to get the exact same design.
  - Invalid or malformed files are rejected with a clear message.
- **Show in Living Artwork** shows the current Studio design in the main artwork; **Back to presets** returns to the six classic motifs.

### Music and audio-reactive visuals
- **Generated music**, synthesised in the browser: *Raag Yaman* (tanpura, sitar, dholak), *Dhol Chaal* (dhol, tumbi) and *Qawwali Mehfil* (voice, harmonium, taali).
- **Uploaded audio:** MP3, WAV, OGG, M4A/AAC and FLAC. Files that can't be decoded are rejected with a message, and current playback carries on.
- **Dhol and Qawwali reaction modes:**
  - In Dhol mode, drum hits are detected as beats and drive pulses, ripples and sparks.
  - In Qawwali mode, vocal intensity drives slower swells, colour drift and growth.
  - The mode is chosen by a track's style tag, or detected automatically for untagged recordings, and can be overridden by hand.
- **Controls:** play, pause, seek, volume, mute and stop. The visuals keep reacting while the sound is muted.
- **Microphone input**, with a clear message if permission is denied. The microphone is released when you stop.
- A single shared AudioContext is used throughout.

### WebXR augmented and virtual reality
- **VR:** an immersive gallery on the page's renderer, with floor tracking, two controllers with laser pointers, and an in-VR panel for choosing presets and visual modes. Thumbsticks turn and scale the artwork, and Exit VR returns you to the website.
- **AR:** places the artwork using surface detection (hit-test) when the device supports it. Without a detected surface it falls back to tap-to-place. The on-screen overlay has scale, rotate, reposition and reset controls.
- **Feature detection and error handling:**
  - The site shows "Supported" or "Unavailable" for each mode and disables the buttons where XR isn't available.
  - It explains insecure (http) connections and denied permissions.
  - It tells you when a session ends unexpectedly and puts the page back to normal.

---

## Performance, memory, accessibility and resilience improvements

### Performance
- **Shader warm-up.** A new artwork's shaders are compiled one at a time, giving control back to the browser between each, and the previous frame stays on screen meanwhile. A "Preparing artwork…" / "Preparing pattern…" status chip is shown during this.
- **Material retirement.** Replaced materials are kept briefly (a queue of up to 240) instead of being disposed at once. Going back to a design seen recently therefore reuses compiled shaders and doesn't recompile them; in testing, 0 programs were compiled on return.
- **No duplicate work.** The AR/VR gallery defers artwork updates while it's off-screen, and each design's blueprint is built once and shared between canvases.
- **Off-screen and hidden canvases** stop rendering. They redraw when resized and resume when they come back into view.

### Memory (fixed in this release)
- **Leaked reflection textures.** Every change of motif or visual mode left one prefiltered reflection texture (PMREM) on the GPU. Over two full motif cycles the main artwork grew from 17 to 30 textures. The reflection environment now updates in place instead of being rebuilt, so the count stays constant (18 → 18) and reflections still update on every change.

### Accessibility
- **Automated accessibility scan (axe-core):** no serious or critical violations at 1440×900 or 390×844.
- **Keyboard:** "Skip to content" is the first thing focused, and there's a visible focus indicator.
- **Status announcements:** loaders and status chips use live status regions, so screen readers announce them.

### Resilience
- **GPU context loss:** a "restoring" overlay is shown, then rendering resumes with a "Graphics restored." notice.
- **Browser storage full or disabled:** a clear message is shown and the rest of the site keeps working.
- **Autoplay blocked (fixed in this release):** this used to fail silently, with no sound and no message. The visitor now sees "The browser blocked audio playback. Tap play again to allow sound."
- **Browser suspends audio:** playback stops, and a notice asks the visitor to press play.
- **No WebGL:** each 3D stage shows a fallback message instead of a spinner that never stops.

### Other fixes in the final audit
- Removed two console warnings: the deprecated `iridescenceThicknessRange` property (replaced with identical values), and an "extension not supported" warning from the shader warm-up check.

---

## Final audit results

Test environment: headless Chrome with SwiftShader software rendering on Windows, and an emulated Meta Quest 3 for WebXR (the IWER emulator).

| Area | Result |
|---|---|
| `npm run build` | Pass |
| `npm run lint` (oxlint) | 0 errors, 79 warnings. The warnings are React-Compiler-style rules flagging the normal React Three Fiber way of updating three.js objects; none were judged to be defects. |
| Production preview smoke test (desktop 1440 px, mobile 390 px) | 10/10: page loads, 3D canvases present, no horizontal overflow, no console errors, no development hooks in the bundle |
| Development hooks excluded from production bundle | Confirmed (6 hooks checked, 0 found) |
| Main artwork: six motifs, judged from screenshots | 6/6 render, with visible pixels, gold detail and distinct geometry |
| Visual modes | All three apply and look clearly different from each other |
| Loaders and first frame (no blank previews) | 10/10; no-WebGL fallback 2/2 |
| Pattern Studio | All families generate; save, load, delete, import and export pass; Show in Living Artwork and Back to presets pass (2.6 s) |
| Music | 31 of 34 checks pass. The 3 failures were fixed-delay checks during periods when software rendering blocked the browser for 7–12 s (see below). |
| Responsive layout (six sizes from 1920×1080 to 360×800) | 22/22: no overflow or clipped text; navigation and mobile menu work |
| Resilience (GPU loss, storage, unexpected XR end, autoplay, microphone denied) | All pass |
| WebXR, **emulated** Quest 3 | VR 9/9 and AR 9/9 in the final runs. The full suite gave 33/34; its one failure was a fixed 1.5 s wait, and the motif check confirms switching works. |
| 16-minute session: 30 Studio generations, 6 family switches, 2 motif cycles | Geometries, textures and shader programs stay flat. Rendered materials that haven't been disposed level off at about 316–365. Retired materials are released (1,467 disposed). JS heap 29 → 36 MB. |

**Failures judged to come from the test environment, not the app.** On the software-rendered test machine, compiling shaders can block the browser for several seconds at a time, and frames arrive about once every 1–2 s. Checks that sample after a fixed delay sometimes failed for that reason. Each one was re-checked by polling until the condition was met, or with timing diagnostics:

- **Dhol beat counts and play-resume timing:** in those windows the browser was blocked for 7–12 s out of 12 s.
- **Visual-mode easing:** it takes about 40 s at this frame rate. A diagnostic run showed it always completes.

These were recorded as environment-related, not as application defects.

---

## Known limitations

- **Software rendering is slow.** On the test machine, single shader-compilation steps still blocked the browser for long periods: up to about 36 s, and about 15 s for an artwork change. The browser receives clicks within about 0.1 s, but the screen can take much longer to update. This is expected to be far better on real GPUs, but **that hasn't been measured**.
- **Software rendering can't compile shaders in the background.** SwiftShader doesn't offer this (the `KHR_parallel_shader_compile` extension), so each shader still blocks while it compiles.
- **Some shader variants compile after the warm-up** finishes, mostly while the page is idle after loading.
- **Extra rendering work:** the reflection environment is re-captured each time the lighting component re-renders, about 16 times per Studio generation. It isn't a leak, but it's avoidable GPU work.
- **First load:** the main artwork and Studio show "Preparing…" over the drawn artwork for roughly 10–20 s on the test machine while their remaining shaders link.
- **Memory trade-off:** keeping retired materials (up to 240) keeps a few more compiled shader programs in memory.
- **Mode-easing speed depends on frame rate:** below about 4 frames per second, visual-mode and Dhol/Qawwali transitions take longer in real time.
- **Remaining console warning:** "THREE.Clock is deprecated" comes from inside React Three Fiber, not this project's code.
- **Lint warnings:** 79 remain (see the audit table).
- **Development build only:** React StrictMode creates a second, unused copy of each material, which inflates the material counts you see in development. Production builds don't do this.
- **Package version:** `package.json` still shows version `0.0.0`. It was left unchanged on purpose, because this freeze doesn't modify configuration.

## Pending real-hardware tests

None of these have been done yet. They're needed before a full production release.

- **Real-GPU performance** on representative desktops, laptops and mobile devices: load time, how long an artwork change takes, responsiveness, frame rate and memory.
- **VR on a real headset** (for example a Meta Quest): controllers, laser selection, thumbstick turning and scaling, comfort and frame rate. *Every VR result above is from an emulator.*
- **AR on real phones** (Android Chrome, plus whatever iOS supports): real surface detection, placement accuracy, the overlay controls and session handling. *Every AR result above is from an emulator.*
- **Audio on real devices:** speakers and headphones, a real microphone, and autoplay and audio-suspension behaviour on iOS Safari and Android Chrome. Microphone tests so far used a simulated device.
- **Cross-browser checks** on Safari, Firefox and Edge. Automated testing used Chrome only.
- **Assistive technology:** a screen-reader pass with real users. Only an automated accessibility scan and keyboard checks have been done.
