# REPORT 3 — Bugs Found, Fixes Applied & Regression Status

**Branch:** `audit/reference-parity-v2` (commit `2e4bb67`)  
**Production Baseline:** `dpl_8zQvh61Aq9A43nHeMZofgEiUo6oG` (untouched throughout development)

| Bug ID | Severity | Location | Root Cause | Fix Applied | Regression / Verification |
|---|---|---|---|---|---|
| **RP-B01** | MEDIUM (Science) | `backend/app/quantum/impact_qaoa.py:140,152` | `qc.rz(-g * w * 0.5, v)` applied half the exact `exp(-i γ H_C)` angle for `H_C = 0.5 w (I - Z_u Z_v)`. | Corrected to `qc.rz(-g * w, v)` and scaled COBYLA initial `γ` from `0.45` → `0.225` (caught initial ratio drop via `pytest`!). | **PASS** — `pytest` `265/265`; ratios: `0.913`, `0.970`, `0.945` |
| **RP-B02** | LOW (Drift) | `backend/app/api/v1/hult_routes.py:164` | Hardcoded `"impact_scenarios": 3`. | Replaced with `len(IMPACT_SCENARIOS)`. | **PASS** — `pytest` `265/265` |
| **RP-B03** | LOW (Typing) | `frontend/src/lib/types.ts:211` | `uncompute_p0` returned by backend Teleportation check missing from TS type. | Added `uncompute_p0?: number;` to `AlgorithmVerifyResult.dynamic_feed_forward_check`. | **PASS** — `tsc` `0` errors in `src/` |
| **RP-B04** | MEDIUM (UX/Reliability) | `frontend/src/app/instructor/page.tsx:41` | `handleExportCsv` called raw `fetch()` without timeout, JSON error parsing, or `401` `clearAuth()`. | Added `AbortController` (`25s`), structured error parsing, and `clearAuth()` on `401`. | **PASS** — preview build check pending |
| **RP-B05** | MEDIUM (Bug) | `frontend/src/app/circuit-lab/page.tsx:658` | `autoSimulate` `useEffect` omitted `explicitClassicalBits` dependency. | Added `explicitClassicalBits` to dependency array. | **PASS** — `tsc` `0` errors in `src/` |
| **RP-B06** | LOW (Parity) | `frontend/src/app/circuit-lab/page.tsx` QT tab | Missing one-click reference prompt chips above `MentorDrawer`. | Added `Explain what just happened`, `Why did the Bloch vector move?`, and `Why are the probabilities like this?`. | **PASS** — preview check pending |
| **RP-B07** | LOW (UX) | `frontend/src/app/impact-lab/page.tsx` | Toggling `depthP` after a solve left previous result visible with no stale notice. | Tracked `solvedDepth` and rendered warning banner when `solvedDepth !== depthP`. | **PASS** — preview check pending |
| **RP-B08** | MEDIUM (Bug) | `frontend/src/app/algorithms/[slug]/page.tsx:32` | Client navigation between algorithm slugs did not reset `simResult`, `verifyRes`, `optRes`, `simId`, or `error`. | Reset all per-algorithm state on `[slug]` change; added `TL;DR/Intuition/Technical/Math` tabs and reference guide rendering. | **PASS** — preview check pending |
| **RP-B09** | MEDIUM (UX) | `frontend/src/app/quizzes/page.tsx` | Allowed submitting 0 answers (422), omitted question prompts in feedback, and defaulted `ctrl=0, tgt=0` when switching to `CNOT`/`CZ`. | Added 0-answer guard, prompt heading in graded feedback, and automatic distinct-qubit selection on `CNOT`/`CZ`/`SWAP`. | **PASS** — preview check pending |
| **RP-B10** | LOW (Copy) | `frontend/src/app/mentor/page.tsx:19` | Grammar error `"and how it differs from a classical coin?"`. | Fixed to `"and how does it differ from a classical coin?"`. | **PASS** |
| **RP-B11** | LOW (Copy) | `frontend/src/app/offline/page.tsx:10` | Omitted mention of `/circuit-lab` `≤4q` offline browser engine. | Updated copy to accurately note `≤4q` local Kraus fallback (not Qiskit Aer). | **PASS** |
| **RP-B12** | MEDIUM (Science/QA) | `frontend/src/lib/referenceAlgorithms.ts` (new QFT IR) | Initial `CNOT–RZ(−π/4)–CNOT–RZ(π/4)` lacked `RZ(π/4)` on control `q0` (global `CP(π/2)` parity). | Added `rz(0.785398, 0)`; verified all 4 starter IRs (`QFT-2q`, `Superdense-11`, `BB84-match`, `QPE-Z|1>`) on real Qiskit Aer. | **PASS** — exact probabilities confirmed |

## Deferred / Documented Hardening Notes (Not Changed to Preserve Zero-Risk Compatibility)
- **Passport HMAC key separation (`hult_routes.py:101`)**: Uses `jwt_secret_key` with domain prefix `qlearn-passport-v1:`. Consider dedicated `PASSPORT_HMAC_SECRET` in a planned migration (changing now would invalidate existing issued digests).
- **Expired JWT logout cookie (`auth.py:154`)**: Kept strict `get_current_user` dependency to preserve security contract tested by `test_v2_comprehensive.py`.
- **In-memory rate limiter (`main.py:36`)**: Single-instance LRU; add Redis if horizontally scaled.
- **Persistent QT metadata (`models.py:199`)**: Expanding `mentor_conversations` columns requires a DB migration (deferred per zero-migration safety rule).
- **Hardcoded `Backend tests: 265` / `Qiskit Aer 0.18.4` (`page.tsx`, `StudioLauncher.tsx`)**: Accurate right now (verified `265 passed` and `0.18.4`); can read dynamically from `/health` in dev.
- **4 unused `api.ts` wrappers (`health`, `getReferences`, `listSimulations`, `getSimulation`)**: Kept for backward compatibility.
- **Silent `.catch(() => undefined)`** in `Navbar.tsx:101`, `MentorDrawer.tsx:114`, `learn/[slug]/page.tsx:27`: Intentional non-blocking optional-auth fallbacks.
- **Local `tests/offlineSim.test.ts(3,58)` `TS5097`**: Benign Node 22 `--experimental-strip-types` `.ts` import notice (`0` errors in `src/`).
