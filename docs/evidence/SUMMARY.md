# Verification Evidence Summary (Post-Merge `main`)

- **Run date:** 31 December 2026
- **Environment:** Windows, Node.js `v22.14.0`, headless Microsoft Edge `159.0.4402.78`
- **Production build:** Passed (`tsc --noEmit`, `vite build`, 49 precached offline shell assets)
- **Data note:** All learners and attempts are synthetic. No clinical or target-child user study has been conducted.

## Automated Suite Results

| Suite | Result | Quality Attributes Covered | Raw Artifact |
|---|---|---|---|
| `npm test` (`tests/api.test.mjs`, incl. `security.test.mjs` & `offline.test.mjs`) | **25 passed, 0 failed** | QA3 Offline recovery, QA5 Security & access control, FR1/FR5/FR6 | [`api-results.txt`](api-results.txt), [`api-results.json`](api-results.json) |
| `npm run test:browser` (`tests/browser.mjs`) | **14 checks passed, 0 failed** | Offline reload, new literacy/numeracy `yes-no`, 8 responsive layouts, **10 WCAG 2.2 AA screen audits (0 violations)**, visual & audio timing | [`browser-results.json`](browser-results.json) |
| `npm run test:performance` (`tests/performance.mjs`) | **17 checks passed, 0 failed** | QA4 timing card, `Save assignments` batching, safe CSV export, learner rename & progress summary | Console run (all passed) |
| `npm run test:extension` (`tests/extension.mjs`) | **4 checks passed, 0 failed** | QA2 isolated 6th activity & 5th renderer (`quick-check`); `src/App.tsx` SHA-256 unchanged | [`extension-results.json`](extension-results.json) |
| `tests/qa1-feedback.mjs` | **15/15 tasks passed** | H4 visual correct/try-again feedback across all 5 activities | Console run (exit 0) |
| `tests/qa1-focus.mjs` | **3/3 viewports passed** | M3 focus stability on hint click (375, 768, 1440 px) | Console run (exit 0) |
| `tests/qa1-sound.mjs` | **All checks passed** | H4 per-device sound option, manual narration while muted, quiet retry | Console run (exit 0) |
| `tests/qa1-targets.mjs` | **12/12 checks passed** | L11 minimum `>=48 px` touch targets across 4 screens × 3 viewports | Console run (exit 0) |

## Feedback Timing Results (31 Samples, Browser Test Run)

| Metric | Median | p95 | Max | Target `<100 ms` |
|---|---|---|---|---|
| **Visual** (tap → 2nd `requestAnimationFrame`) | **4.8 ms** | **8.6 ms** | **8.7 ms** | Pass (proxy) |
| **Audio** (tap → browser `playing` event) | **4.8 ms** | **6.2 ms** | **7.2 ms** | Pass (browser estimate) |

*Measurement limit:* These values are browser event estimates recorded in desktop headless Edge. They exclude physical display refresh and speaker hardware latency, as well as the ~31–34 ms quiet lead-in at the start of the WAV files. Real-tablet acoustic latency has not been measured.

## Screenshots

- [`screenshots/02-teacher-workspace.png`](screenshots/02-teacher-workspace.png) — Teacher workspace with assignment controls and device sound option.
- [`screenshots/04-picture-choice-offline.png`](screenshots/04-picture-choice-offline.png) — Learner picture-choice exercise running offline with feedback badges and hint.
- [`screenshots/07-practice-report.png`](screenshots/07-practice-report.png) — Teacher practice report with per-learner summary and diagnostics timing card.
- [`screenshots/09-ben-activities.png`](screenshots/09-ben-activities.png) — Literacy and numeracy activities assigned through the shared catalogue.
- [`screenshots/10-yes-no-exercise.png`](screenshots/10-yes-no-exercise.png) — Registered `yes-no` exercise renderer with visual feedback support.
