# شد حيلك — Motion Universe / Immersive 3D

This release transforms the platform into an immersive 3D educational experience inspired by the user's 13-second reference video.

## Identity and Motion
- Custom Arabic «ش» brand emblem with a coordinated animated intro.
- Three.js WebGL scene: beveled emblem, orbit rings, interlinked 3D chain, procedural book, atom, graduation cap, crystal fragments, and atmospheric particles.
- Smooth scene/camera shifts for Home, Stages, Grades, Subjects, Results, and Share.
- Pointer/touch parallax, animated section entrances, and motion-aware reduced-motion behavior.
- Deep vivid purple-only material palette, cinematic lighting, glass controls, and illuminated section rules.

## Retained functions
- Official Telegram test destination remains https://t.me/dodeksks.
- Results archive for third intermediate and sixth preparatory remains.
- Share page and QR Code remain.

## Technology
- Three.js is pinned at 0.188.0 using jsDelivr's ES module CDN.
- 3D elements are procedurally generated; no external model downloads are needed.
- Pixel ratio is capped and mobile animation is throttled to reduce GPU load.
- If WebGL is unavailable, the visual interface retains a CSS fallback.

## Deploy
Upload these files together to the root of the existing GitHub Pages repository:
1. `index.html` — replace the current site file
2. `share-qr.png` — retain the sharing QR asset
3. `shid-haylak-logo.svg` — add as browser icon / vertical logo
4. `shid-haylak-wordmark.svg` — horizontal logo lockup
5. `README.md` — project notes

Do not upload the ZIP archive itself.

## Current limitation
This is a static frontend release. The full secure admin CMS, database, file manager, and server-side content editing are separate backend work and are not represented as complete here.
