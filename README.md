# El Clásico — Matchday 3D

**Live demo:** https://el-clasico-matchday.vercel.app/

Independent, fictional Bernabéu-inspired football stadium and seat-preview concept. No official club or venue affiliation, live ticket inventory, or payment processing. The crests identify the teams for this illustrative concept; team marks belong to their respective owners.

## Features
- Interactive Three.js stadium map with seating blocks and four tiers, roof, lighting, scoreboards, player benches and tunnel.
- GSAP camera transitions, selectable row/seat, simulated booking availability, draggable seat views and direct seat switching.
- Watermarked demo ticket, responsive controls and compatibility renderer.

## Run locally
Serve `dist/` over HTTP, e.g. `python3 -m http.server 8000 --directory dist`, and open http://localhost:8000. `npm run check` checks the main JavaScript module. Three.js and GSAP are included locally with their accompanying notices.

No external database, tracking, payments or audio.
