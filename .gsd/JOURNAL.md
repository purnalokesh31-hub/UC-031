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
