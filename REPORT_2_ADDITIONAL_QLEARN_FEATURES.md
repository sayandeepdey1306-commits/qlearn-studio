# REPORT 2 — Additional QLearn AI Features (Beyond Reference)

**Audit Target:** `https://qlearn-ai-web.vercel.app/` (branch `audit/reference-parity-v2`, commit `2e4bb67`)  
**Source Auditor:** `research` subagent `9fe46855-badb-4aa5-bcb7-986e7ddb39ca` + automated tests (`pytest` 265/265, `npm test` 8/8, Qiskit parity script).

| # | Additional Feature | Location | Validation Performed | Status | Notes / Remaining Limits |
|---|---|---|---|---|---|
| 1 | **Applied Civic Impact QAOA Sandbox** | `/impact-lab`, `impact_qaoa.py` | `pytest` + live Qiskit COBYLA on all 3 scenarios (`0.913`, `0.970`, `0.945` ratio vs exact brute-force) | **WORKING** | Exact `RZ(-γw)` phase fixed + stale `depthP` banner added on branch |
| 2 | **Real-Hardware Noise Lab** | `/circuit-lab`, `simulator.py` | `pytest` + Aer `NoiseModel` depolarizing 1q/2q + readout fidelity/TVD | **WORKING** | Monotonic fidelity decay verified |
| 3 | **Offline ≤4q Browser Kraus Engine** | `frontend/src/lib/offlineSim.ts` | `npm test` (`8/8 PASS` — all 12 gates, Bell/GHZ, c-bit mapping, Kraus noise, DAG depth) | **WORKING** | Transparently labeled "not Qiskit Aer"; fixed seed `42` offline |
| 4 | **Live DB Impact Telemetry & SDG Model** | `/impact`, `hult_routes.py` | Live HTTP `200`, `data_source: live_database`, `sims=169` | **WORKING** | Replaced hardcoded `impact_scenarios: 3` with `len(IMPACT_SCENARIOS)` |
| 5 | **Faculty Classroom Console (RBAC)** | `/instructor`, `hult_routes.py` | `pytest` RBAC `401/403` + CSV CWE-1236 formula neutralization | **WORKING** | Added 25s timeout + `ApiError` body parse + `401` `clearAuth()` on CSV export |
| 6 | **Opt-In HMAC-SHA256 Skill Passport** | `/passport/[userId]`, `hult_routes.py` | `pytest` + live HTTP `200` on public sample passport | **WORKING** | Uses `jwt_secret_key` domain-prefixed; consider dedicated signing key in future |
| 7 | **5-Language Grounded QT Mentor** | `/mentor`, `MentorDrawer.tsx`, `mentor.py` | `pytest` injection guardrails, `simulation_id` ownership, `EN/Hinglish/HI/BN/TA` | **WORKING** | Typo fixed in `/mentor`; history table omits `language`/`suggested_circuit` on reload |
| 8 | **AST-Safe Qiskit-Like DSL Code Lab** | `/code-lab`, `code_parser.py` | `pytest` + live `POST /api/v1/code/parse` rejecting `os.system` (`HTTP 422`) | **WORKING** | Pure `ast.parse`, zero `eval`/`exec`, depth/length/null-byte guards |
| 9 | **Circuit IR v1 + Multi-SDK Registry** | `circuit_ir.py`, `sdk_adapters.py` | `pytest` strict schemas (`StrictInt`/`StrictFloat`/`StrictBool`) + DB CRUD ownership | **WORKING** | Cirq & PennyLane explicitly marked `planned_p2` |
| 10 | **VQE H₂ (STO-3G) + Dynamic Teleportation** | `algorithms.py`, `simulator.py` | `pytest` O'Malley et al. PRX 2016 coefficients (`<1.6 mHa`) + Aer `if_test` uncompute | **WORKING** | Added `uncompute_p0?: number` to frontend `types.ts` |
| 11 | **Bernstein–Vazirani (4q)** | `/algorithms/bernstein-vazirani` | `pytest` deterministic hidden string recovery | **WORKING** | Present in QLearn AI (not a hub page on reference) |
| 12 | **Phase-Sensitive Challenge Grading** | `/quizzes`, `learning_routes.py` | `pytest` exact canonical statevector fidelity `≥ 0.99` | **WORKING** | Added empty-submit guard, question prompts in feedback, distinct-qubit auto-pair |
| 13 | **Linear Workbench UX + `⌘K` Palette + PWA** | `Navbar.tsx`, `CommandPalette.tsx`, `public/sw.js` | `next build` + `17/17` HTTP `200` + `sw.js` excludes `/api/*` | **WORKING** | Collapsible rail, dark/light toggle, keyboard command menu (`26` items incl. `/materials` + new guides) |
| 14 | **Production Security & Resource Controls** | `config.py`, `security.py`, `main.py` | `pytest` SQLite/wildcard/weak-JWT guards, JTI revocation, rate limits, Aer semaphore | **WORKING** | In-memory rate limiter is per-process (single-instance safe; Redis needed if horizontally scaled) |
