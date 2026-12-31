# DailySteps Prototype Submission — CKS221/CSE341 Assignment 2

- **Group:** Group 8
- **Leader:** SONG BO (24101927)
- **Submission Date:** 31 December 2026

## Group Members & Contributions

| Member | Student ID | Contribution |
|---|---|---|
| SONG BO | 24101927 | Group Leader & QA4 Performance: real visual/audio feedback timing instrumentation, device-local timing diagnostics card, Save assignments batching, safe CSV export, learner rename and progress summary (PR #2, `fix/performance`). |
| JIANG YUXUN | 23304975 | QA3 Offline Resilience: resolved stale-draft lockout (H1), stranded pending uploads after unassignment (H2), permanent-error retry loop blocking (M1), and stale token overwrite race (M2); added offline sync regression tests (PR #1, `fix/offline`). |
| WANG XILIN | 23305751 | QA5 Security & Deployment: implemented `TRUST_PROXY` origin handling and Vite dev proxy fix (H3), automatic teacher session cleanup on learner-mode reload (M8), listen error handling (L1), DB-backed session lookup (L3), input type check (L8), and expired-token/security tests (`fix/security-h3-m8-l1`). |
| LIN HUAJIAN | 24101881 | QA1 Usability & Accessibility: improved learner feedback symbols and per-device sound handover option (H4), fixed focus-jump scrolling on small viewports (M3), enlarged touch targets to >=48 px (L11), and added 4 QA1 Playwright tests (`fix/usability`). |
| WANG ZIXU | 23305752 | QA2 Modularity & Extensibility: integrated the `yes-no` renderer module via the auto-discovered registry, added basic literacy and basic numeracy routines with SVG/WAV assets, updated documentation descriptions and test scripts (`feat/extensibility`). |

## Repository & Access

- **GitHub URL:** https://github.com/parodoxwish/CSE341Project
- **Repository Access:** Public repository (Owner username: `parodoxwish` — no password required for browser access or `git clone`).
- **Demonstration:** Live in-class system demonstration.

## Local Prototype Account

- **Local URL:** `http://localhost:3410`
- **Teacher username:** `teacher`
- **Teacher password:** `DailySteps2026!`

See [README.md](../README.md) and [docs/evidence/SUMMARY.md](evidence/SUMMARY.md) for reproduction commands and post-merge verification evidence.
