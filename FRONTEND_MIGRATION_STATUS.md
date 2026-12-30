# QLearn AI: DTU Frontend Replication Checkpoint (`FRONTEND_MIGRATION_STATUS.md`)

**Started:** 2026-12-30T19:05+05:30  
**Development Branch:** `feat/dtu-frontend-replication` (branched from `main` @ `0355486`)  
**Reference Site:** `https://qlearn-ai-dtu.vercel.app/`  
**Live Production (UNTOUCHED):** `https://qlearn-ai-web.vercel.app/`
- Frontend Rollback Target: `dpl_9TN7g4h554t2M72YqGKdTJTxtrBQ` (`main` @ `0355486`, `READY`)
- Backend Rollback Target: `dpl_EvKMLh6gEANDTaDdtbHT7EyaBmc1` (`main` @ `0355486`, `READY`)

## Discovery Summary (Completed — Zero Backend Changes Needed)
- **AGENT 1 (`d2381d54`, browser):** Inspected `https://qlearn-ai-dtu.vercel.app/` across 21 routes at `1440x900` and `390x844`, exact dark/light CSS vars, `Inter` + `IBM Plex Mono`, `lucide-react`, full-viewport particle `<canvas>`, 8 `<canvas>` scenes on `/overview` (backdrop + Bloch Core + 3x 3D Interactive Quantum Diagrams + 3x Core Quantum Pillars), 7-tab Workspace preview, Algorithm Focus Gallery (orbital SVG + blur siblings), 4-tab Feature Showcase, 6-step Learning Pipeline, Bottom Split Row, full-screen `/` glitch/stroke/dot-grid hero (noted DTU mobile pill collision bug to fix), and 3-col IDEs.
- **AGENT 2 (`96c476b8`, research):** Mapped all 26 existing routes, 14 components, 4 window events, 4 honeypot forms, 2 `localStorage` keys, `offlineSim.ts` 8/8 tests, and all 5 static assets in `frontend/public/` (zero video files in repo). Found `/materials` slug mismatch (`/learn/measurement-and-collapse` vs `/learn/measurement`).
- **AGENT 5 (`d0435ff8`, research):** Confirmed all 68 backend endpoints (`1` `/health` + `67` `/api/v1/*`) remain untouched, including `backend/app/quantum/mentor.py` (Gemini `gemini-3.5-flash-lite` JSON contract), OAuth PKCE, Admin MFA, Neon schema, Qiskit Aer engine, and AST Code Lab parser.

## Scope & Preservation Checklist
- [x] Phase 1: Full reference & codebase discovery (`AGENT 1`, `AGENT 2`, `AGENT 5`)
- [ ] Phase 2: Branch `feat/dtu-frontend-replication`, install `three@^0.188.0`, `@types/three`, `lucide-react@0.460.0`
- [ ] Phase 3: Design system (`globals.css`, `tailwind.config.ts`, `layout.tsx` `Inter` + `IBM Plex Mono` + Dark/Light toggle, `manifest.json`, `sw.js`, `sitemap.ts`)
- [ ] Phase 4: Restore & enhance 3D scenes (`QuantumBackdrop`, `CryoBlochCoreCard`, `CoreQuantumPillars`, `LiveStateFlowCard`, `QuantumDiagrams3D`, `WorkspaceTabsShowcase`, `AlgorithmFocusGallery`, `StudioLauncher`, `BlochSphere3D`, `SimulationResults`)
- [ ] Phase 5: Landing `/` full-screen hero (mobile-fixed) + `/overview` 9-section showcase
- [ ] Phase 6: Merge `Navbar.tsx` (Cryo-Sim `228px`/`56px` rail + Dark/Light toggle + v2 nav/Admin/Support/AnnouncementBar/Footer/hydration fix), `CommandPalette.tsx` (theme toggle + admin gate), `Footer.tsx`, `CookieConsent.tsx`, `AnnouncementBar.tsx`, fix `/materials` slug
- [ ] Phase 7: Fix any hardcoded light/maroon colors across all 27 routes; build (`29/29`), `npm test` (`8/8`), `pytest` (`272`)
- [ ] Phase 8: Push branch -> Vercel Preview Deployment -> full desktop/mobile/3D visual comparison & functional QA
- [ ] Phase 9: Safe zero-downtime merge/release to `main` + live production verification
