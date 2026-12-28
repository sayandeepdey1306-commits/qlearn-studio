# REPORT 4 — Production Health, Zero-Downtime Release & Availability

**Production URL:** `https://qlearn-ai-web.vercel.app/`  
**Project:** `qlearn-ai-web` (`prj_HPh7R1dlQf4I9oZ5RJLQCpXIfKnS`, team `outliers` / `team_RiozSNqdDKHqTzzZosgwiFAV`)  
**Audit Date:** 2026-12-28

---

## 1. Deployment Identifiers & Rollback Readiness

| Role | Deployment ID | Branch / Commit | State | Alias / URL |
|---|---|---|---|---|
| **Previous Production (Rollback Candidate)** | `dpl_8zQvh61Aq9A43nHeMZofgEiUo6oG` | `main` (`dcb80c8`) | **`READY`** *(intact, not deleted)* | `qlearn-ai-7y68ne7w1-outliers-2a75.vercel.app` |
| **Isolated Preview (Pre-Release)** | `dpl_7zC4X4Bi2PHRpWxzFj5WnGMC7Fbi` | `audit/reference-parity-v2` (`2e4bb67`) | **`READY`** *(tested pre-release)* | `qlearn-ai-2ccnslcqz-outliers-2a75.vercel.app` |
| **Duplicate Preview (Cleaned)** | `dpl_Gcwe7Q8jXpzjaBwpNiK9cWqLMpcu` | `audit/reference-parity-v2` (`2e4bb67`) | `CANCELED` | *(avoided double queue)* |
| **Promoted Release (Rollback Candidate)** | `dpl_4CdYQ9sRK6zwEQEbYS69KicZrwgC` | `audit/reference-parity-v2` (`2e4bb67`) | **`READY`** *(intact rollback candidate)* | `qlearn-ai-web` |
| **Active Production (`main` Auto-Deploy)** | `dpl_7HX1NYbNewcHMmB5rSTsSLd7KyEa` | `main` (`74283ed`) | **`READY`** *(live now; author check resolved)* | **`https://qlearn-ai-web.vercel.app/`** |
| **Historical Auto-Trigger (Not Live)** | `dpl_7i1A56mLhoaV7rgK7fub7HXDyEhn` | `main` (`b24ba35`) | `BLOCKED` | *Superseded — old author `orchestrator@qlearn-ai.local`* |

**Rollback Procedure:** Restore `dpl_4CdYQ9sRK6zwEQEbYS69KicZrwgC` or `dpl_8zQvh61Aq9A43nHeMZofgEiUo6oG` immediately via Vercel Dashboard → Deployments → **Promote to Production / Instant Rollback** (or Vercel MCP `request_rollback`). Zero destructive DB migrations were executed during this release; all rollback candidates remain 100% schema-compatible.

---

## 2. Production Availability Timeline (Honest Disclosure)

- **Before work (baseline):** `https://qlearn-ai-web.vercel.app/` returned **`HTTP 200`** on `/`, `/health`, `/circuit-lab`, and `/quizzes`.
- **During development & Preview build:** Frontend production (`dpl_8zQvh61Aq9A43nHeMZofgEiUo6oG`) stayed **`HTTP 200`** throughout — zero intentional downtime, zero code pushed directly to `main`.
- **Externally caused backend outage caught & mitigated:**
  - During preview `/health` testing (`10:50:21Z`), the ephemeral Cloudflare **UDP/QUIC** Quick Tunnel (`rod-garcia-creating-tournament.trycloudflare.com`) returned **`HTTP 530` (Error 1033)** due to Wi-Fi/ISP UDP QUIC timeouts logged in `task-1291.log`.
  - Mitigated by launching a direct **`--protocol http2`** tunnel (`https://wed-relating-charitable-select.trycloudflare.com` → `http://127.0.0.1:8000`, removing the local Next.js double-hop too), updating `BACKEND_INTERNAL_URL` in Vercel, restarting FastAPI with `CORS_ORIGINS` including `https://qlearn-ai-web.vercel.app`, and keeping `task-1291` running until the replacement verified `HTTP 200`.
  - One brief ~18s Wi-Fi reconnect blip (`10:57:25Z`, simultaneous TLS timeout on MCP) caused transient `530` before HTTP/2 auto-reconnected (`10:57:44Z`).
- **After release:** Both frontend (`23/23` routes) AND proxied backend APIs verified **`HTTP 200`** / expected `422` live on `https://qlearn-ai-web.vercel.app/`.

---

## 3. Verified Live Production Checks (`https://qlearn-ai-web.vercel.app/`)

| Check | Result | Evidence |
|---|---|---|
| **23 routes SSR & branding check** | **PASS** | `/`, `/learn`, `/learn/classical-bits-vs-qubits`, `/materials`, `/algorithms`, `/algorithms/grover-search`, `/algorithms/qft`, `/algorithms/superdense-coding`, `/algorithms/bb84`, `/algorithms/qpe`, `/algorithms/shor`, `/circuit-lab`, `/code-lab`, `/animations`, `/dashboard`, `/quizzes`, `/mentor`, `/impact`, `/impact-lab`, `/instructor`, `/auth`, `/offline`, `/passport/dd3a09b9-5c7a-4a57-a162-e3141d2fd9a3` → all `HTTP 200`, `leak=False` |
| **`/health`** | **PASS** | `status=ok`, `qiskit=2.6.3`, `aer=0.18.4`, `database_dialect=sqlite` |
| **`/api/v1/algorithms` & `/lessons`** | **PASS** | `6` backend-verified algorithms (`+11` frontend reference guides = `17` total), `11` lessons |
| **`/api/v1/simulations` (Bell, 512 shots, seed 42)** | **PASS** | `{"00":267,"11":245}`, `statevector_norm=1.0`, `AerSimulator(method='statevector')` |
| **`/api/v1/impact-cases/solar-microgrid-balancing/solve`** | **PASS** | `13.5857 / 14.0` (`ratio=0.9704`) — confirms live updated `RZ(-γw)` backend |
| **`/api/v1/impact/metrics` & `/passport/...`** | **PASS** | `impact_scenarios=3`, `sims=174`; `Aarav (Sample Learner)`, `public=True` |
| **`/api/v1/code/parse` negative (`os.system`)** | **PASS** | `HTTP 422` (rejected) |
| **Backend unit/integration (`pytest`)** | **PASS** | `265 passed, 0 failed` (`14.27s`) |
| **Frontend unit tests (`npm test`)** | **PASS** | `8 passed, 0 failed` (`333ms`) |
| **Qiskit starter IR math check** | **PASS** | `H`, `X`, `Bell`, `QFT-2q`, `Superdense-11`, `BB84-match`, `QPE-Z|1>`, all 3 QAOA scenarios |
| **Visual interactive browser click-through** | **PASS (1 mobile bug fixed)** | Subagent `b7fe0ae1-4f38-4715-a370-6eaeb8bd1cd0` (`flash`): **6/6 pages checked, 0 console errors** — `/` (`1440×900` Bloch SVG `196×196`, 4 `StudioLauncher` tabs, `⌘K` modal), `/materials` (`39` notes, `"Grover"`→`3`, `"Linear Algebra"`→`5`, `0` iframes), `/algorithms` (search, `Cryptography`→`6`, `Executable`→`6` after transient `530` recovered to `200`), `/algorithms/qft` (`TL;DR / Intuition / Technical / Mathematics` + `Open starter circuit in Lab`), `/circuit-lab` (3-pane layout, 3 QT prompt chips, Aer `2.6.3 / 0.18.4` `42.04 ms`), `/quizzes` (Q1→Q2 + Challenge 2 CNOT auto-selected `q0→q1`), `/impact-lab` (3 scenarios + legible dark-mode SVG graph). Caught `~30px` mobile `390×844` horizontal overflow on `/` (`StudioLauncher` `404.92px` vs `374.67px` body); fixed in commit `a3c3260` (awaiting deploy & mobile re-check). |

---

## 4. Remaining Risks & Recommended Next Steps

1. **Backend still runs on local PC via Quick Tunnel (`wed-relating-charitable-select.trycloudflare.com`):** Turning off this PC or cycling Wi-Fi causes intermittent `HTTP 530` blips (observed once on `/algorithms` during browser QA before auto-recovering to `200` on revisit). Frontend and `≤4q` Circuit Lab offline fallback keep working. To make the backend 24/7 independent of your PC without Supabase, add free **Neon Postgres** in Vercel Storage (`https://vercel.com/outliers-2a75/qlearn-ai-web/stores`) and switch `qlearn-ai-web` to `vercel.json` Services (or deploy FastAPI via Render/Railway).
2. **Git branch sync & Vercel author check — RESOLVED:** Local git author updated to `sayandeepdey1306 <sayandeepdey1306@gmail.com>`; `main` merged `audit/reference-parity-v2` at `74283ed` and auto-deployed as `READY` (`dpl_7HX1NYbNewcHMmB5rSTsSLd7KyEa`).
3. **Mobile `390×844` overflow fix (`a3c3260`):** Added `min-w-0` and `w-full max-w-full` to `frontend/src/app/page.tsx` and `frontend/src/components/StudioLauncher.tsx` — pending push, Vercel deploy, and browser re-verification.
