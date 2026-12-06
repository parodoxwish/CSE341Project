# Extending DailySteps

## Add a routine

Add an activity to `shared/activities.json` with a unique ID, integer version, title, icon and tasks. Every task has an ID, registered type, prompt, audio asset, hint, options and answer. Existing `choice`, `next` and `sequence` tasks reuse the common engine. Add original SVG and WAV assets under `public/`, restart the API, build the client, assign the routine and prepare the learner device again.

Do not overwrite an activity version that has recorded attempts. This prototype ships one version of each activity. A production catalogue must retain old versions or provide a migration path so queued work can still be graded.

## Add a renderer

Copy `examples/yes-no.tsx` to `src/exercises/types/yes-no.tsx`. Add a task with `type: "yes-no"`, two options and a string answer. `registry.ts` discovers default exports at build time. The learner screen renders the component through `RendererProps`; no new branch is needed in the screen. The server accepts the task because it uses the existing choice-compatible answer contract.

Verification: `node tests/extension.mjs` builds an isolated copy, adds the renderer and a matching routine, prepares a learner and submits an incorrect then correct response. It verifies completion, server-derived metrics and that the engine file is unchanged. Results are in `test-results/extension-results.json`. Offline replay is covered for the shipped routines by the separate browser suite; the extension experiment does not claim separate offline coverage of its new renderer.

## Boundaries

The registry extends presentation, not every possible exercise. Free text, speech recognition, unordered sets or partial credit require changes to validation, grading and evidence. This explicit boundary prevents the report from claiming unlimited extensibility.
