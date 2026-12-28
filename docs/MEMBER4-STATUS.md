# No. 4 status report: QA4 Performance and teacher-side fixes

**Owner:** Song Bo · **Date:** 28 December 2026 · **Branch:** `fix/performance` (not merged into `main` yet)

## Summary

M14, M11, L9 and M12 are done. No. 3 agreed to the `submit()` change, so the timing card now shows real results.

| Item | Status | What is left |
|---|---|---|
| M14 Real feedback timing | **Done** | Collect results on the demo tablet if possible |
| M11 Save assignments | **Done** | Nothing |
| L9 Safe CSV export (optional) | **Done** | Nothing |
| M12 Rename / progress summary (optional) | **Done** | Nothing |

## Done

### Real feedback timing (M14)
- `submit()` records the time from the answer tap to the visual feedback, and to when the browser starts playing the sound.
- The correct and try-again sounds load with the app, so they are not fetched again for each answer.
- If sound is off or cannot play, audio is recorded as not measured and practice continues.

### Timing card (M14)
- Added at the bottom of **Practice reports**.
- Shows Visual and Audio separately, each with median, p95 and max.
- Shows the real result, even at or over 100 ms.
- Shows "Not measured" instead of 0 ms when there is no audio timing.
- Labelled "Browser estimate, does not include speaker delay".
- Keeps the latest 100 timings on the device only, without learner names.
- Has a **Clear timings** button.

### Save assignments (M11)
- Each learner has one **Save assignments** button, so quick ticks no longer overwrite each other.
- The button only works when ticks have changed. If saving fails, the ticks stay.
- **Prepare this device** is disabled, with a hint, while that learner has unsaved ticks.
- Choosing another learner on **Overview** clears all unsaved ticks and shows a message.

### Safe CSV export (L9)
- Exported text such as `=1+1` is no longer run as a formula by spreadsheet programs.

### Rename and progress summary (M12)
- **Learners** has a **Rename** button for each learner. Ticks, records and points are kept.
- A device that is already prepared shows the old name until it is prepared again.
- **Practice reports** has a **Progress by learner** table: practices, first-try accuracy, total points and last practice.
- The server has one new route, `PATCH /api/students/:id`, for the signed-in teacher's own learners only.
- Archiving or deleting learners is not included.

## Still waiting

| Who | What is needed | Why |
|---|---|---|
| **No. 5** | Add `tests/performance.mjs` to `test:all` in `package.json` | So these tests run with everyone's |
| **No. 1 and No. 2** | Merge by 28 December | So this branch can be updated before its PR on 29 December |

## Timing results

Measured on 27 December 2026 on a Windows 11 computer with headless Microsoft Edge. All values are in milliseconds.

| Run | Answers | Visual median / p95 / max | Audio median / p95 / max |
|---|---|---|---|
| Full browser test | 31 | 6.1 / 7.6 / 8.8 | 3.1 / 4.9 / 5.6 |
| Normal speed | 40 | 6.4 / 8.2 / 8.9 | 3.6 / 4.4 / 5.4 |
| Processor slowed 6 times | 40 | 21.5 / 31.9 / 38.1 | 32.1 / 56.2 / 87.5 |

**Limits**
- These are browser estimates, not screen or speaker measurements.
- Audio does not include speaker delay or the quiet start of each sound file (about 31-34 ms). With that added, the slowest answer in the slowed run would be about 120 ms, so do not claim that sound is always heard within 100 ms.
- The slowed run only imitates a slow device. No real tablet has been tested.

## Test results

Run on 28 December 2026 on Windows 11 with headless Microsoft Edge.

| Test | Result |
|---|---|
| `tests/performance.mjs` (new) | 17 of 17 checks passed |
| `tests/api.test.mjs` | 12 of 12 tests passed |
| `tests/browser.mjs` | 13 of 13 checks passed |
| `tests/extension.mjs` | 4 of 4 checks passed |

- The values used to check the card display in `tests/performance.mjs` are made up. Use the timing results above as evidence instead.
- Not tested on a real tablet.

## Files changed

| File | Change |
|---|---|
| `src/App.tsx` | Teacher area, `submit()` and imports |
| `src/timings.ts` | New: stores and summarises timings |
| `src/feedbackSound.ts` | New: preloads and plays the correct and try-again sounds |
| `src/components/QualityDiagnostics.tsx` and `.css` | New: timing card |
| `src/components/RenameLearner.tsx`, `ProgressSummary.tsx`, `LearnerProgress.css` | New: rename form and progress table |
| `server/app.mjs` | New rename route only. **No. 1 and No. 2, please note.** |
| `tests/performance.mjs` | New: tests for this work |
| `tests/browser.mjs` | Names the reports table, and saves the real visual and audio timings in the test results. **No. 5, please note.** |
