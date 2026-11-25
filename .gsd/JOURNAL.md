# Stability verification — 25 November 2026

Scope: the user's requested step 1 stability pass. Existing deployment edits and
course-registration-management were excluded from this work.

## Changes

- Removed automatic background disease training and in-place model replacement.
- Validated corrections against the active model's labels and English names.
- Made pending feedback replacement/retraction transactional; missing scans return 404.
- Counted unique pending scans without the former 100-row status truncation.
- Applied the main prediction validation to readable aliases on /yield/predict.
- Returned controlled responses for missing advisory configuration, malformed release
  pointers, truncated model artifacts, and disease runtime errors.
- Restricted production file serving to frontend/dist; unknown API routes return 404.
- Updated README scope, active-release metrics, setup and API example behavior.

## Evidence

Baseline: 17 backend tests passed; frontend production build passed with Vite 5.4.21,
1,960 modules transformed, build completed in 15.00 seconds.

Final command: `.venv/Scripts/python.exe -X utf8 -m unittest discover -s backend/tests -v`

Result: 25 tests passed. Full output: STABILITY_TESTS.txt. Tests include actual
all-crop model inference, real ONNX execution using a generated image, prediction
reproducibility, calibration, feedback retries/retractions, missing/corrupt resources,
invalid inputs, API prefix, static path traversal, research artifacts and quantum trace.
Disease runtime execution is not evidence of diagnostic accuracy.

Live Uvicorn HTTP smoke check (temporary database, automatically stopped afterward):

```json
{"health":"ok","release":"20260923T165440412719Z","frontend_status":200,"rice_yield_qph":55.03,"disease_ready":true,"disease_classes":38,"isolated_database":true}
```

The first subprocess smoke check reached these endpoints but its temporary-file
cleanup failed because a Windows launcher child retained the log. The identified
smoke child was stopped, then the check was rerun with an in-process server thread;
the repeat exited successfully and shut down cleanly.

`git diff --check` passed for all files edited in this task. Unrelated existing
deployment files still have trailing blank-line warnings and were left untouched.

## Limits

No new frontend UI changes were made. Browser interaction checks for saving/reopening
fields, backup import, and complete offline reload were not performed. External NASA
requests and container/cloud deployment were not exercised. Synthetic yield scope
and absence of independent disease field accuracy remain unchanged.

## Backup recovery and offline follow-up — 25 November 2026

Implemented shared validation for startup, storage events and imports: checks
record shapes, unique IDs, analysis/harvest references, numeric measurements,
supported crop/version and compatible cached metrics. Malformed optional metrics
are discarded. Files are limited to 10 MB and UTF-8 BOMs are accepted.

Restoration now previews counts, preserves the previous saved text, and writes
the replacement before updating React state or announcing success. A successful
restore unlocks saving after unreadable startup data. Forms/results remount to
prevent old drafts overwriting restored ones. Added a pasted-JSON alternative,
file-read failure messages, and scrollable backup controls.

An additional reproduced failure: opening an unvisited lazy screen while the
server was stopped blanked the entire app. Per-screen error boundaries now keep
navigation usable and offer reload after reconnection.

Evidence:

- `npm.cmd test` in frontend: 9 passed, 0 failed. Covers exported backup/BOM,
  malformed records, duplicate IDs, invalid references, corrupt startup recovery,
  preserving raw originals, failed preservation/replacement writes, cleared drafts,
  optional metric caches, and complete analysis/harvest round trips.
- `npm.cmd run build`: production build passed, 1,961 modules transformed.
- Chrome, isolated origin `http://127.0.0.1:8123`: malformed backup rejected with
  "No records were replaced" and the original field still visible.
- Valid preview/cancel left the field at 4 ha; confirmed restore replaced it with
  the backup's 2.5 ha. Full backup rendered 1 field, 1 analysis, 1 explicitly
  synthetic harvest record. The record displayed 5.00 observed q/ha, confirming
  the restored outcome rendered; it is not a real agricultural observation.
- Restored draft N=111 survived reload; later edits N=112, N=113 and N=114 also
  survived reloads. Field editing after restoration saved 4 ha and survived reload.
- With the verified temporary Uvicorn server stopped, cached dashboard, fields
  and history reopened; editing/saving drafts and pasted-JSON restoration worked.
  Attempted inference showed the connection error and created no analysis.
- Unvisited Research initially produced a blank app before the boundary fix.
  On the final boundary build, unvisited Leaf scan displayed the recovery message;
  navigation back to fields and dashboard still worked and N=114 was retained.
  After server restart, Reload this screen loaded Leaf scan successfully and
  History still contained the restored record.
- Desktop screenshots were inspected for the backup panel and offline fallback.

Limits: Chrome's extension file chooser remains blocked by its existing file-URL
permission. Actual restoration was exercised through the pasted-JSON UI, which
uses the same parser and persistence path. Corrupt-startup and quota failures
were verified with storage regression tests rather than by modifying the user's
browser storage. Offline checks used a stopped local server, not an OS network
setting change. No production-origin data, model files or deployment edits changed.
