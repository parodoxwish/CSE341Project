# DailySteps — PPDK USM Digital Learning Platform

**CKS221/CSE341: Software Architecture and Design (Semester 1, 2026/2027) — Group 8**

DailySteps is a local-first web and tablet learning prototype designed for children with special needs (including autistic learners) at PPDK USM. It combines a low-clutter, touch-friendly **Learner Workspace** (picture choice, next-step, tap-to-order sequence, and yes/no exercises across five learning routines) with a **Teacher Workspace** for alias management, routine assignment, device handover, practice reports, and quality diagnostics.

## Group 8 Members

| Name | Student ID | Role & Quality Attribute | Branch |
|---|---|---|---|
| **SONG BO** *(Leader)* | 24101927 | QA4 Performance & Teacher Workspace | `fix/performance` (PR #2) |
| **JIANG YUXUN** | 23304975 | QA3 Offline Resilience & Sync Recovery | `fix/offline` (PR #1) |
| **WANG XILIN** | 23305751 | QA5 Security & Deployment | `fix/security-h3-m8-l1` |
| **LIN HUAJIAN** | 24101881 | QA1 Usability & Accessibility | `fix/usability` |
| **WANG ZIXU** | 23305752 | QA2 Modularity & Extensibility | `feat/extensibility` |

## Quick Start (Production Prototype)

Requires **Node.js 22.14+** (uses built-in `node:sqlite`; no external database needed).

```powershell
npm ci
npm run build
npm start
```

Open **http://localhost:3410**.

- **Teacher username:** `teacher`
- **Demonstration password:** `DailySteps2026!` (local prototype credential only)

The first launch creates `data/dailysteps.sqlite` with three fictional learners (**Ami**, **Ben**, **Kai**) and five learning activities (washing hands, brushing teeth, packing a school bag, basic literacy, and basic numeracy).

For UI development, run `npm run dev` (Express API on `3410`, Vite dev server on `5173`). Offline service worker behaviour must be verified using the production build served by `npm start`.

## Key Workflow (Online & Offline)

1. Sign in as the teacher, select a learner, tick assigned activities, and click **Save assignments** (if modified).
2. Optionally enable **Play answer sounds on this device** for this learner, then click **Prepare this device**. Wait until the offline bundle and audio cache are ready.
3. Click **Start learning**. The teacher session is cleared before tablet handover; learner mode retains only a 30-day device-scoped upload capability.
4. To test offline resilience, disable network access in DevTools, reload the page, complete an activity, reload again, and reconnect. Attempts persist in IndexedDB and sync automatically while the app is open (with a manual **Sync now** button).
5. Return to **Teacher sign in** → **Practice reports** to inspect server-verified records, per-learner summaries, **CSV export**, and the **Quality diagnostics** timing card.

## Remote Tablet / HTTPS Proxy Configuration

The server binds to `127.0.0.1:3410` by default. For remote devices over HTTPS (required for Service Workers outside localhost):

- Set `HOST=0.0.0.0` behind a TLS-terminating reverse proxy that preserves the `Host` header and sets `X-Forwarded-Proto: https`.
- Set `TRUST_PROXY=1` (matching the number of trusted proxy hops).
- Set `COOKIE_SECURE=1` so teacher session cookies carry the `Secure` attribute.

## Quality Attributes & Verification Evidence

| Attribute | Key Architectural Mechanisms | Evidence |
|---|---|---|
| **QA1 Usability / Accessibility** | Single-task screens, `>=48 px` touch targets, per-device sound option, manual narration even when muted, visual correct/try-again card badges, one-time heading focus, WCAG 2.2 AA scans | `tests/qa1-*.mjs`, `tests/browser.mjs`, [docs/evidence/SUMMARY.md](docs/evidence/SUMMARY.md) |
| **QA2 Modularity / Extensibility** | Auto-discovered `src/exercises/types/*.tsx` registry implementing `RendererProps`, shared `activities.json` catalogue with 5 routines (including literacy & numeracy) and `yes-no` renderer | `tests/extension.mjs`, [docs/evidence/extension-results.json](docs/evidence/extension-results.json) |
| **QA3 Offline Resilience** | Versioned Service Worker precache (49 assets), atomic IndexedDB draft/attempt commits, stale-draft recovery, historical-snapshot upload recovery, permanent HTTP error blocking (`blocked` state), token-race protection | `tests/offline.test.mjs`, `tests/browser.mjs`, [docs/evidence/api-results.txt](docs/evidence/api-results.txt) |
| **QA4 Performance (`<100 ms`)** | Local answer check, preloaded feedback sounds, browser timing instrumentation (visual second-frame proxy + audio `playing` event), device-local latest-100 timing diagnostics card | `tests/performance.mjs`, [docs/evidence/browser-results.json](docs/evidence/browser-results.json) |
| **QA5 Security** | 12-hour `HttpOnly`/`SameSite=Strict` teacher sessions, auto-logout on learner-mode reload, 30-day SHA-256 hashed scoped device tokens, origin verification with `TRUST_PROXY`, server-authoritative grading & idempotent attempt IDs, safe CSV formula escaping | `tests/api.test.mjs`, `tests/security.test.mjs`, [docs/evidence/api-results.txt](docs/evidence/api-results.txt) |

## Reproducing All Checks

```powershell
npm run test:all
```

This runs the production build, API/security/offline tests (`tests/api.test.mjs`), end-to-end offline browser & WCAG suite (`tests/browser.mjs`), performance & teacher UI suite (`tests/performance.mjs`), isolated extensibility proof (`tests/extension.mjs`), and all four QA1 suites (`tests/qa1-*.mjs`).

All verified post-merge outputs and representative screenshots are archived in [`docs/evidence/`](docs/evidence/).

## Project Structure

- `src/` — React/TypeScript teacher and learner workspaces, IndexedDB storage (`storage.ts`), sync coordinator (`sync.ts`), feedback sounds (`feedbackSound.ts`), timing store (`timings.ts`).
- `src/components/` — `QualityDiagnostics`, `ProgressSummary`, `RenameLearner`.
- `src/exercises/types/` — Auto-discovered exercise renderers (`choice`, `next`, `sequence`, `yes-no`).
- `shared/` — Versioned `activities.json` catalogue and authoritative server-side `grading.mjs`.
- `server/` — Express 5 API (`app.mjs`), safe startup handler (`index.mjs`), SQLite bootstrap (`db.mjs`).
- `public/` — Original SVG illustrations and pre-generated offline WAV narration.
- `tests/` — API, security, offline, browser, performance, extension, and QA1 verification suites.
- `docs/` — Architecture report, decisions, extensibility guide, demo script, submission details, and `docs/evidence/`.

## Known Limitations

- Automated tests use synthetic learners on desktop headless Microsoft Edge; no clinical or target-child user study has been conducted.
- Browser visual and audio timing values are browser event estimates and exclude physical display refresh and speaker hardware latency.
- Offline uploads retry while the app is open; background sync after closing the browser is not implemented.
- Local IndexedDB data is unencrypted at rest; shared classroom tablets require teacher supervision.
- Content is currently English-only and requires PPDK educator review before real classroom use.
