# DailySteps

Visual daily living skills practice for PPDK USM. This coursework prototype includes a React/TypeScript client, Express API, SQLite database, offline learning, architecture report, evidence and demonstration materials. Group review and classroom content validation are still required.

## Start the complete prototype

Use Node **22.14 or newer** (the project uses the built-in `node:sqlite` module). A warning about SQLite being experimental is expected on Node 22.14. No separately installed database is needed.

```powershell
npm ci
npm run build
npm start
```

Open **http://localhost:3410**. Teacher username: **teacher**. Demonstration password: **DailySteps2026!**. These are prototype app credentials, not GitHub credentials. The first launch creates `data/dailysteps.sqlite` and three fictional learners: Ami, Ben and Kai. A changed `DEMO_TEACHER_PASSWORD` only applies when seeding a new database; it does not change an existing teacher password.

On Windows, `Start-DailySteps.cmd` provides the same start workflow: it installs dependencies if missing, builds if the production bundle is missing, then starts the server. Re-run `npm run build` manually after source changes.

For UI development, `npm run dev` starts the API on 3410 and Vite on 5173. Offline functionality must be verified against a production build served by `npm start`, not the development server.

## Demonstrate the main workflow

1. Sign in, choose Ami and select **Prepare this device**. Wait until the application and audio are cached.
2. Choose **Start learning**. This ends the teacher session before tablet handover.
3. Sound defaults off; enable it if desired. Complete an activity using pictures, optional narration and hints.
4. Open the teacher area, sign in, select **Practice reports**, then refresh to see synchronised records.
5. For an offline demonstration, prepare the device online, use browser developer tools to disable the network, reload, complete an activity, reload again and reconnect. Upload is automatic while the app is open; a manual **Sync now** action is also available.

The application must have been prepared online before offline use. Teacher administration requires a connection. Offline uploads retry on reconnect, on load and every 15 seconds while the page is open. Background uploading after the browser is closed is not implemented. Do not clear site storage while records are pending. Device preparation expires after 30 days; teacher sessions expire after 12 hours.

## Remote tablet or smartboard

The default server binds to loopback. Set `HOST=0.0.0.0` only for an intended network deployment and serve through an HTTPS reverse proxy. Service workers require HTTPS on a remote device; an ordinary HTTP LAN IP is insufficient. Set `TRUST_PROXY=1` (matching the number of trusted reverse proxies) and `COOKIE_SECURE=1` when serving through an HTTPS reverse proxy that preserves the `Host` header and sets `X-Forwarded-Proto`. The initial project does not configure a public host, certificate, institutional sign-in or backups.

## Validation

```powershell
npm test
npm run test:browser
```

API tests use an isolated in-memory database. Browser tests use a separate in-memory server, a built production client and the installed Microsoft Edge (`BROWSER_CHANNEL=chrome` selects installed Chrome). They cover offline reload, saved answers, completed queue durability, automatic upload, all three routines, responsive layouts, accessibility scans and feedback timing. Results: `test-results/browser-results.json`; API output: `test-results/api-results.txt`. Browser tests regenerate a visual demonstration recording in `output/demo/DailySteps-walkthrough.webm`.

Performance instrumentation measures click-handler-to-second-animation-frame delay. It is a visual feedback proxy, not physical display measurement or acoustic latency. Automated accessibility checks are limited checks, not evidence of usability with target children. All test data are fictional.

## Project map

- `src/`: teacher/learner UI, IndexedDB repository and sync coordinator.
- `src/exercises/types/`: auto-discovered exercise renderer modules.
- `shared/activities.json`: versioned routines and task content; `shared/grading.mjs`: server-side grading.
- `server/`: API, access policies, SQLite schema and bootstrap.
- `public/pictures/`, `public/audio/`: original SVG illustrations and generated offline narration.
- `docs/`: editable reports, diagrams, decisions, demo script and group review checklist.
- `output/pdf/`: A1 report, two-page A2 submission sheet and supplementary quality evidence.
- `output/demo/`: walkthrough recording.

## Add content or an exercise type

Adding a routine requires a new activity object, version and valid assets. Existing renderer types require no learner screen changes. Teacher assignments reference exact activity versions.

For a new exercise type, add a default-exported module `{ type, Renderer }` under `src/exercises/types/`, using `RendererProps`, then add a task that names the new type. Equality grading currently supports a string or an exact ordered string array. A genuinely different answer model needs an explicitly reviewed grading strategy and API validation change; the renderer interface does not make arbitrary grading extensible. See `docs/extensibility-guide.md` and `examples/yes-no.tsx`.

## Before submission

Start with `docs/HANDOVER.zh-CN.md`. Replace all group identity, contribution, repository and demonstration URL fields with real information. Do not claim invented user studies or measured acoustic latency. A1 is due **15 November 2026**, as confirmed by the user. A2 dates conflict between the course planner and assignment instructions; verify in e-learn. Review the course policy concerning fully AI-generated work and make your own substantive changes and explanations before submission.

This repository has not been published to GitHub, and nothing has been submitted to e-learn. Do not put personal account passwords, access tokens, or real child data in a public repository.
