# Living Truck Art

**زندہ ٹرک آرٹ: where Pakistani heritage meets generative technology.**

Living Truck Art is an interactive digital exhibition inspired by the hand-painted trucks of Pakistan. A procedural 3D
truck-art flower blooms in real time. It responds to Dhol and Qawwali music, can be redesigned in a generative
Pattern Studio, and can be placed in your room with augmented reality or explored in a virtual gallery.

Every petal, bead, chain and feather is built from mathematics in the browser. There are no 3D model files and no
artwork images.

---

## Features

| Area | What it does |
|---|---|
| **Living Artwork** | Procedural 3D flower: layered enamel petals, peacock fan, ornament rings, a jewelled core. Six classic presets (Gul, Mor, Chamak, Kanwal, Zanjeer, Shairi). Drag to rotate, scroll or pinch to zoom, click to pulse, full screen. |
| **Music** | Three generated pieces (Raag Yaman, Dhol Chaal, Qawwali Mehfil), your own recordings (MP3, WAV, OGG, M4A/AAC, FLAC), or the microphone. Bass, mid, treble, beats and voice drive the art. Dhol and Qawwali modes are tagged or detected automatically. Includes a floral spectrum visualiser. |
| **Pattern Studio** | Generative engine with 6 motif families, 9 controls, 8 palettes plus custom colours. Designs are seeded and reproducible. Save, restore, delete, and export/import JSON. |
| **Shaders** | Custom GLSL enamel, iridescent, ornamental gold and glowing-edge materials. Living patterns, bloom, atmosphere and particles. Three visual modes: **Traditional**, **Neon Heritage** and **Royal Gold**. |
| **AR / VR** | WebXR augmented reality (surface placement, move, scale, rotate) and a virtual truck-art gallery with controller interaction, all using the same artwork engine. |
| **Polish** | Loading screen, toasts, GPU context-loss recovery, hidden-tab pausing, reduced-motion support, keyboard navigation, and responsive layout from 360 px phones to 1920 px desktops. |

## Technology

React 19 · Vite 8 · Three.js r187 · React Three Fiber 9 · Drei · GLSL · Web Audio API (incl. AudioWorklet) ·
WebXR Device API · GSAP · Framer Motion · Tailwind CSS v4 · Lucide icons. **No 3D or XR libraries beyond these.**

## Getting started

Requires Node.js 20 or newer.

```bash
npm install        # install dependencies
npm run dev        # development server → http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve the production build → http://localhost:4173
npm run lint       # oxlint
```

To deploy, upload the contents of `dist/` to any static host. **Use HTTPS**, which WebXR and the microphone require.

## Using the exhibition

### Music
1. Open **Music** (or press *Play music* under the main artwork).
2. Pick a generated track, or choose **Add your Dhol or Qawwali recording** (or drag and drop files). Supported:
   MP3, WAV, OGG/Opus, M4A/AAC, FLAC, up to 200 MB. Files are checked before they're added, analysed locally, and
   never uploaded.
3. Tag a recording **Dhol** or **Qawwali** (click the tag), or leave **Auto** and the style is detected from the
   rhythm and spectral balance. *Use microphone* lets the art listen to the room.
4. Use play/pause, stop, seek, volume and mute. Muting keeps the visuals reacting.

### Pattern Studio
1. Choose a **motif family** (Gul, Mor, Kanwal, Chamak, Zanjeer, Shahkar).
2. **Form**: complexity, petals, symmetry, ornament density, feathers and randomness rebuild the geometry. Scale,
   rotation and colour intensity apply live. Edit the **seed** to recreate any design exactly.
3. **Colour**: pick one of eight palettes, or tap a swatch to set any of the eight colour roles.
4. **GENERATE NEW ART** (new seed), **Randomize** (new seed, settings and palette), **Reset** (the family's signature
   design).
5. **Library**: name and save designs (stored in this browser), restore or delete them, and export/import JSON.
6. The ⤢ button shows the design in the main Living Artwork and in AR/VR.

### AR & VR
WebXR needs **HTTPS** (or `localhost`) and a compatible device:

| Experience | Works on |
|---|---|
| AR | Chrome on ARCore-capable Android phones. Meta Quest Browser (passthrough). |
| VR | Meta Quest Browser. Chrome/Edge with a PC VR headset (SteamVR/OpenXR). |
| Neither | iOS Safari and most desktop browsers without a headset. The page explains why. |

**Testing on a phone (Android):** run `npm run dev` and connect the phone by USB. Open `chrome://inspect` on the
computer and add port forwarding `5173 → localhost:5173`. Then open `http://localhost:5173/#immersive` on the phone
and tap **Start AR**. Point at a floor or table until the gold ring appears, then tap to place.

**Testing on Meta Quest:** turn on developer mode and connect the headset by USB. Run `adb reverse tcp:5173 tcp:5173`,
then open `http://localhost:5173/#immersive` in the Quest Browser and press **Enter VR**. You can also open an HTTPS
deployment directly.

**VR controls:**
- Point at the floating panel and pull the trigger.
- Thumbstick: turn and resize the artwork.
- Grip: bloom pulse.

**AR controls:**
- Tap to place; tap again to move.
- On-screen buttons turn, resize, re-place, reset and exit.

## Architecture

```
src/
  App.jsx                    page composition; heavy sections are lazy-loaded and prefetched when idle
  context/ArtContext.jsx     shared state: preset, audio status, visual mode, Studio design, toasts
  audio/                     AudioEngine (one AudioContext), AudioAnalyzer (features), synths, onset AudioWorklet
  generator/                 pure-JS pattern engine: seeded RNG, families, palettes, blueprints, storage
  xr/                        WebXR detection, session options, error messages, XR store
  hooks/                     visibility, in-view, GPU status, showcase artwork, studio state, media queries
  components/
    sections/                Navbar, Hero, Experience, Motifs, Immersive, Music, About, Footer
    studio/ music/ ui/       Pattern Studio, music console and spectrum, shared UI (toasts, ornaments…)
  three/
    LivingArtScene, HeroScene, immersive/   the three renderers (inline 3D + XR)
    flower/                  TruckArtFlower (blueprint renderer), petals, ornaments, feathers, core, beat FX
    shaders/chunks.js        GLSL library (enamel, iridescent, gold, rim, living patterns, waves, grading)
    audioUniforms.js         shared shader uniforms: music, visual modes, reduced motion; applyLook()
    effects/ particles/      bloom, atmosphere; ornamental particles, golden dust, chase lights, flow trails
```

**Design principles:**
- The music, visual mode and reduced-motion settings reach every material through shared uniforms, so they never
  recompile shaders.
- Geometry is rebuilt only when a blueprint's structure changes.
- Per-frame values never go through React state.
- Every renderer pauses when it's off-screen or the tab is hidden, and disposes its GPU resources on unmount.

## Robustness

| Situation | Behaviour |
|---|---|
| No WebGL | A message replaces each 3D stage; the rest of the site works. |
| GPU context lost | A "restoring" overlay shows, then rendering resumes automatically with a toast. |
| Scene error | An error boundary keeps it from breaking the page. |
| Audio blocked by autoplay or paused by the browser | A clear message explains it, and *play* resumes it. |
| Microphone denied or missing | A specific message explains which. |
| Invalid audio file | Rejected with a reason; current playback continues. |
| XR unsupported, denied or failing | An explanation is shown and the page recovers. |
| XR session ended by the headset | A toast appears and the page is restored. |
| localStorage full or disabled | A clear error; designs can still be exported as JSON. |
| Invalid or malformed design JSON | Rejected with a reason. |

## Accessibility

- A skip link and semantic landmarks.
- A visible gold focus ring, and labels on every icon button.
- Screen-reader announcements for notifications, the music style and studio progress.
- No information carried by colour alone.
- `prefers-reduced-motion` slows the shaders, stops decorative loops and auto-rotation, and turns off entrance
  animations.

## Testing status

Automated tests run in headless Chrome (puppeteer-core). AR and VR were exercised with Meta's **IWER** WebXR emulator
(an emulated Quest 3). These test scripts are development tools kept outside the repository.

| Area | Status |
|---|---|
| Build & lint | ✅ `npm run build` passes; `npm run lint` reports 0 errors (the remaining warnings are mostly React-compiler purity rules that flag Three.js objects being changed inside `useFrame`, which is how React Three Fiber animates) |
| Production build | ✅ `npm run preview`: loads on desktop and mobile with a clean console and no test hooks |
| Responsive (1920, 1440, 1366, 768, 390, 360 px) | ✅ no horizontal scroll, overflow or clipped controls; navigation works |
| Accessibility (axe-core, desktop + mobile) | ✅ no serious or critical violations |
| Main artwork, presets, shaders, visual modes | ✅ automated |
| Music: generated tracks, uploads (WAV), invalid files, Dhol/Qawwali detection, volume/seek/pause | ✅ automated |
| Microphone | ✅ with Chrome's fake device; permission denial handled |
| Pattern Studio: families, palettes, sliders, seeds, save/restore/export/import | ✅ automated |
| WebXR detection, unsupported and denied paths | ✅ automated |
| AR and VR sessions, controllers, placement, exit | ✅ **emulated only** (IWER) |
| GPU context loss, hidden-tab pause, memory across generations and XR cycles | ✅ automated |

**Not yet verified on real hardware:** AR on a physical Android phone (real surface hit-testing and the DOM overlay),
VR on a physical headset (comfort, controllers, hand tracking, frame rate), iOS/Safari and Firefox, and GPU frame
rates. The test machine renders WebGL in software at about 1–2 fps.

Some audio checks depend on timing, such as how quickly a Dhol/Qawwali weight builds up or how many beats are counted
in a fixed window. On the slow test machine these occasionally missed their thresholds. Each one passed when measured
in the page itself or once the values had settled. Repeat them on a machine with a GPU.

## Known limitations

- **AR on iPhone/iPad:** iOS Safari doesn't support WebXR, so AR/VR are unavailable there.
- **Audio in some headset browsers:** a few may pause page audio in immersive mode; the art stays interactive.
- **Saved designs stay in one browser:** they're kept in this browser's local storage. Use JSON export to move them.
- **Lighter detail on phones:** phones use a lighter quality tier (fewer ornaments, no bloom, simpler materials).
- **Beat accuracy:** beat detection is designed for clear percussion; ambient recordings may stay in Qawwali-style
  visuals.

---

*Dedicated to the truck artists of Pakistan: “Every truck is a canvas, and every road is an exhibition.”*
