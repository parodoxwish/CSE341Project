# No. 4 status report: QA4 Performance and teacher-side fixes

**Owner:** Song Bo · **Date:** 27 December 2026 · **Branch:** `fix/performance` (not merged into `main` yet)

## Summary

M11 and L9 are done. M14 is partly done: the timing card works, but it has no real data until `submit()` is changed, which needs No. 3's OK.

| Item | Status | What is left |
|---|---|---|
| M14 Real feedback timing | **Partly done** | Record real timings in `submit()` |
| M11 Save assignments | **Done** | Nothing |
| L9 Safe CSV export (optional) | **Done** | Nothing |
| M12 Rename / progress summary (optional) | **Not started** | Group OK to skip it |

## Done

### Timing card (part of M14)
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

## Still waiting

| Who | What is needed | Why |
|---|---|---|
| **No. 3** | OK for No. 4 to edit `submit()` and the correct/try-again sounds in `src/App.tsx`. No. 3 keeps the layout, icons, hints and Listen button. | Needed to finish M14 |
| **No. 5** | Add `tests/performance.mjs` to `test:all` in `package.json` | So these tests run with everyone's |
| **No. 1 and No. 2** | Merge by 28 December | So this branch can be updated before its PR on 29 December |
| **Everyone** | OK to skip M12 | Renaming needs `server/app.mjs`, which No. 1 and No. 2 are changing |

### After No. 3 agrees
1. Preload the correct and try-again sounds.
2. Record the time from the answer tap to visual feedback and to the start of sound playback.
3. Save each result so the card shows it.
4. Test with sound on and off, then collect real results, on the demo tablet if possible.

## Test results

Run on 27 December 2026 on Windows 11 with headless Microsoft Edge.

| Test | Result |
|---|---|
| `tests/performance.mjs` (new) | 11 of 11 checks passed |
| `tests/api.test.mjs` | 12 of 12 tests passed |
| `tests/browser.mjs` | 13 of 13 checks passed |
| `tests/extension.mjs` | 4 of 4 checks passed |

- The timing values in `tests/performance.mjs` are made up to check the display. **Do not use them as performance evidence.**
- Not tested on a real tablet.

## Files changed

| File | Change |
|---|---|
| `src/App.tsx` | Teacher area only, plus one import |
| `src/timings.ts` | New: stores and summarises timings |
| `src/components/QualityDiagnostics.tsx` and `.css` | New: timing card |
| `tests/performance.mjs` | New: tests for this work |
| `tests/browser.mjs` | One line, because the reports page now has two tables. **No. 5, please note.** |
