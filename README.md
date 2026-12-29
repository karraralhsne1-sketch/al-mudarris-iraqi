# SHID HAYLAK — Premium Motion / Glass Worlds V5

## Experience structure
The homepage now follows an intentional hierarchy:
1. One clear primary action: start the student's learning journey.
2. One secondary action: open the Telegram test bot.
3. A separate quick-access glass panel for study stages, ministry results, official news, and sharing.
4. A preview of the three educational worlds.

## Original 3D worlds
Three independent procedural 3D environments are generated in Three.js:
- Primary: open book, translucent crystal, learning blocks, floating light details.
- Intermediate: atom, electron paths, molecular structure, scientific prism.
- Preparatory: graduation cap, layered books, academic columns, orbital details.

The scenes are separate Three.js groups and are activated according to the chosen stage. The camera position and look target interpolate on navigation. The central brand mark is a custom beveled 3D medallion with a sculpted abstract Arabic "ش" stroke and three signature points.

Note: these are original procedural geometries built in code, not imported high-poly Blender/GLB character assets. This keeps the project portable and the download small. A next production-art phase can replace or augment them with hand-modelled GLB assets.

## Motion and sound
- Cinematic introduction and branded 3D logo reveal.
- Eased camera transitions between home, stage gallery, selected stage, subjects, results, news, and sharing.
- Optional generated UI chime using the Web Audio API.
- Sound is OFF by default and starts only after the user explicitly enables it.
- Respects `prefers-reduced-motion`.

## Mobile performance
- Device pixel ratio is capped to reduce fill-rate load.
- Antialiasing is disabled on low-power/mobile devices.
- Lower particle count on mobile.
- Mobile rendering is throttled to a lower frame rate.
- WebGL rendering pauses when the browser tab is hidden.
- Existing stage cards remain usable as a CSS fallback when WebGL is unavailable.
- Three.js resources are procedural and do not require external 3D model downloads.

## Existing features retained
- Six-station kinetic navigation chain with draggable orb.
- Telegram test bot: https://t.me/dodeksks
- Ministry results archive: third intermediate and sixth preparatory.
- Ministry of Education news feed from the public preview of @Educationiq.
- Share screen and `share-qr.png`.
- GitHub Actions news sync and GitHub Pages deployment workflow.

## Deployment
Upload these files to the root of the existing repository, preserving folders:
- `index.html` — replace the current page
- `news.json`
- `share-qr.png`
- `shid-haylak-logo.svg`
- `shid-haylak-wordmark.svg`
- `.github/workflows/sync-ministry-news.yml`
- `scripts/fetch_ministry_news.py`

Do not upload the ZIP archive itself.

### GitHub Pages setup
The workflow deploys through GitHub Actions. In repository Settings → Pages → Build and deployment → Source, choose **GitHub Actions**. Then open Actions and run `Deploy Shid Haylak + Sync Ministry News` once manually if the workflow does not start after commit.

## Research basis and design rationale
This release uses a curated review of award-winning WebGL case studies and established interaction/performance guidance. It does not claim that 500 complete websites were manually audited or that external AI models were run.

Useful references:
- Three.js renderer and responsive/performance guidance: https://threejs.org/docs/pages/WebGLRenderer
- Three.js responsive rendering: https://threejs.org/manual/pages/responsive.html
- Three.js animation loop and tab behavior: https://threejs.org/manual/pages/creating-a-scene
- Spline scene optimization: https://docs.spline.design/exporting-your-scene/how-to-optimize-your-scene
- NN/g visual hierarchy and homepage usability: https://www.nngroup.com/articles/principles-visual-design/ and https://www.nngroup.com/articles/113-design-guidelines-homepage-usability/
- Rive state machine transitions: https://rive.app/docs/editor/state-machine/state-machine
- Immersive WebGL case examples: https://www.cosmos.studio/projects/cosmos-studio-3d-agency-website


## 2026-12 admissions + class library update
- Added a dedicated Iraq university-admissions entry with governorate, institution-type, and academic-year selectors. It intentionally does not fabricate university rows or cutoffs; connect a verified Ministry of Higher Education dataset/API before publishing results.
- Added a class-specific blog/library shell for textbooks, notes, summaries, and tests. Content remains marked as unpublished until administrators add verified files.
- Added a five-question website preview flow. After five answers, the page directs students to the existing Telegram bot (@dodeksks). The included sample questions are demonstration content, not curriculum-certified question-bank material.
- Refined the visual layer toward restrained architectural glass, deeper neutral-violet surfaces, and page-turn camera-like transitions.


## Academic Worlds UI update (December 2026)
- Added a locally bundled cinematic academic environment image featuring learners and discipline-related visual references.
- Added 10 dedicated subject portals with subject-specific palettes, vector diagrams, motion treatments, and library entry points.
- Added improved beveled glass controls and a sequenced page transition with a Three.js scene crossfade cue.
- The current 5-question quiz remains a UI/flow demonstration and must be replaced with grade- and curriculum-specific verified question banks before it is presented as an academic quiz.
- Admissions filters still require an authoritative structured Ministry dataset/API before showing actual institutions or cutoffs. Class libraries still need source-verified uploads and an admin/content backend.


## Video-reference motion pass (V8)
- Added `VIDEO_REFERENCE_STUDY_AR.md` with a timed breakdown of the supplied 13.287-second reference clip and the design principles extracted from it.
- Replaced the oversized planet-like hero sphere and reframed the academic background to remove the wireframe globe and busy right-side panel.
- Added an interlocking glass-link sculpture, geometric intro shards, and a 17-link Three.js foreground sweep for page changes.
- Added direction-aware perspective transitions for page panels and rebuilt the bottom route into seven destinations: home, stages, library, admissions, tests, results, and news.
- Removed a duplicate stage preview from the homepage and reduced decorative labels to keep the first screen calmer.
- Added dedicated Three.js objects for the learning library and university-admissions pages.

### Validation notes
Inline JavaScript syntax, import-map JSON, duplicate IDs, navigation counts, and offline DOM interactions were checked. The Chromium smoke test intentionally omitted the external Three.js module to test UI flows without CDN access; actual WebGL rendering and physical-phone GPU performance still need verification after deployment.


## V9 — actual 3D architecture pass
- Replaced the previous CSS-only ring sculpture in the hero with a real Three.js architectural scene layer: monumental arch, columns, reflective floor, curved knowledge path, and four bevelled glass portal objects.
- Added restrained portal float and camera parallax; the linked metallic/glass chain remains the transition object between sections.
- Replaced the previous hero background asset with a custom academic library scene featuring students, architectural arches, study displays, and a clear text area; it contains no planet/globe centerpiece.
- Mobile layout removes the decorative CSS ring group and gives the hero background a vertical crop with a readable text panel.
- Three.js is loaded from the configured CDN import map; a network connection is required for the live WebGL scene. If WebGL or the CDN is unavailable, the academic hero image and CSS UI remain as fallback.
