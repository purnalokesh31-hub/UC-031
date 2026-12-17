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

## Step 2 rice data and proposed use case — 25 November 2026

Created research/RICE_USE_CASE.md with a proposed AP Kharif transplanted-rice
forecast at day 60 after transplanting, intended for agronomist pilot inspection
and measured-harvest follow-up. Historical reconstruction remains development
work; target grain basis, input availability and independent validation remain gates.

Created and executed research/audit_rice_readiness.py. It profiles the already
explored CIMMYT survey, checks its source checksum and reproduces the saved
benchmark's filter counts. It reads only the historical pilot's manifest,
frozen protocol and CSV header. No reserved pilot outcome row is loaded or scored.

Audit output: research/audits/2026-11-25/rice_data_readiness.json.

Observed results:

```json
{"eligible_survey_rows":31181,"eligible_ap_rows":1463,"ap_years":{"2017":13,"2018":1234,"2019":216},"positive_urea_after_day_60_rows":300,"positive_urea_missing_timing_rows":0,"harvest_on_or_before_day_60_rows":0,"reserved_outcome_rows_read":false}
```

Reconciled region/year counts, 584 approximate AP coordinate cells, 331 multi-row
cells, transplant-year consistency, and the frozen historical role total of 544.
Reviewed the local XLSX codebook via its XML content. Confirmed whole-season
fertilizer definitions, oxide P/K units, mapped pH and harvest-derived variables.
Source MD5s match the existing metadata and the current CIMMYT v3.1 record.
Reviewed saved AP cross-region error: MAE 14.73 q/ha, R2 -0.441; this is not a
new AP-trained or day-60 forecast result.

Primary source checks: CIMMYT v3.1 confirms two-decimal coordinate truncation and
CC0; the source article's author-hosted PDF describes farmer-reported AP yield
labels and retrospective surveys. These checks do not establish field accuracy.

No model was fitted, no new weather was downloaded, no source data/model release
was changed, and no district reserved outcomes were inspected. Unrelated deployment
edits remain excluded. The next action is an as-of-day-60 feature availability and
fertilizer reconciliation audit, followed by a declared development protocol.

## Day-60 fertilizer reconstruction — 25 November 2026

Executed research/audit_day60_features.py against the same source checksum and
1,463-row AP cohort. New report: research/DAY60_FEATURE_AUDIT.md. Outputs under
research/audits/2026-11-25/day60 include a 1,463-row hashed-key audit CSV, a
16-entry feature-availability CSV and an aggregate summary JSON. No targets or
precise coordinates are included in the new per-record CSV.

Observed counts: documented N60 available 1,461; source-accounted P60 available
862; K60 available 108 (all zero); joint availability 96. Two records have an
application after their recorded harvest. Fourth-urea amounts are NA for all
1,463; that slot was flagged rather than represented as an observed zero.

All 1,463 rows reconcile the standard dose slots to each of five supplied N
components, Total_N and N_kg_ha within 1e-6 tolerance. Maximum total difference:
5.68e-14 kg/plot. Maximum rate difference: 5.40e-13 kg/ha. N through cutoff plus
post-cutoff N also reconciles. There are 317 records with any recorded mineral N
after day 60 (the previous 300 counted urea only). Component agreement is internal
arithmetic consistency, not evidence that missing doses were physically absent.

Other gaps: 114 SSP/TSP users lack application dates; 1,303 MOP users lack dates;
518 compound users lack explicit P/K grades. Organic product counts are 486
positive, 123 missing; organic N was not inferred. Isolated seasonal diagnostics
imply SSP P2O5 fraction 0.18 in 81 records; this was not used to construct a
cutoff feature and needs source-grade/formula confirmation.

Validation command: `.venv/Scripts/python.exe -X utf8 -m unittest discover -s research/tests -p test_day60_features.py -v`.
Result: 4 tests passed, covering inclusive cutoff, missing versus zero amounts,
positive-dose timing, and invalid nutrient fractions. Additional row-count,
hashed-key uniqueness, blank-exclusion and all-seven-reconciliation assertions
passed. Generation reconciles the source hash, cohort and arithmetic before output.

No models were trained or changed, no weather data were fetched, and no district
lockboxes were read. Next action: declare a restricted retrospective feature/split
protocol or obtain the missing timing/grades before attempting the fuller input set.

## Restricted rice baseline protocol — 25 November 2026

Frozen protocol ap-rice-day60-baseline-v1 in research/protocol, with a readable
specification, machine-readable JSON and metadata-only assignments CSV. Added
research/freeze_ap_day60_baseline.py and five protocol tests. Seven source concepts
produce four numeric and four categorical inputs. Fixed comparisons are median,
Ridge and random forest, plus Ridge/forest without documented N. No tuning.

The 1,461 retained rows occupy 214 fine-grid blocks and 135 coarse-grid blocks.
Five spatial folds use disjoint fit/calibration/test blocks and test each row
once. Coarse-grid sensitivity is predeclared. Chronological fit/calibration/test
counts are 998/247/216; latest earlier harvest 2019-02-28 precedes earliest future
cutoff 2019-06-01. Future test includes 154 new-block rows and 62 earlier-covered
rows. Geographic/time confounding and prior source exploration are documented.

Verification: `.venv/Scripts/python.exe -X utf8 -m unittest discover -s research/tests -p test_ap_day60_protocol.py -v`
passed all five tests: outcome/order independence, grouped isolation/exhaustive
test coverage, earlier-label availability, Decimal boundaries and immutable writes.
Repeated `research/freeze_ap_day60_baseline.py --freeze` produced identical files.
Additional real-cohort assertions verified isolation, temporal counts, no yield
columns in assignments and matching code/assignment hashes. Canonical assignment
SHA256: 1ea9efc4135851d26a93f9ba31f0c18b289b068f118628eaed1ac84db6836511.

MAE is primary; RMSE, R2, bias, empirical 90% interval coverage/width and paired
block-bootstrap comparisons are specified. No models were fitted or scored,
app models were not changed and the separate district lockbox was not opened.
Next step is implementation of the frozen comparisons when requested; prospective
capture/target verification and fresh harvest outcomes remain release prerequisites.

## Frozen rice baseline execution — 25 November 2026

Implemented research/run_ap_day60_baseline.py and an independent verifier,
research/verify_ap_day60_results.py. Output is in
research/results/ap_rice_day60_baseline_v1, with a second complete reproduction
in ap_rice_day60_baseline_v1_reproduction. Interpretation and prioritized app
gaps are in research/results/AP_RICE_DAY60_BASELINE_V1_RESULTS.md.

Executed fixed median/Ridge/forest and predeclared no-N ablations on ten spatial
folds plus the chronological split: 44 estimator fits, 11 references. No tuning,
exported estimator or release promotion. Saved 15,690 held-out predictions,
aggregate/per-fold metrics, subgroup results, diagnostics, 1,000-replicate paired
block-bootstrap comparisons, package versions and canonical artifact/code hashes.

An initial identity check stopped before fitting because Python integer year keys
are strings after JSON serialization. Fixed the runner to normalize that comparison
and added a full frozen-identity/matrix regression test. Frozen protocol unchanged.

Validation: `.venv/Scripts/python.exe -X utf8 -m unittest discover -s research/tests -p test_ap_day60*.py -v`
returned `Ran 10 tests ... OK`. Coverage includes original protocol invariants,
finite-sample interval order, hand-calculated metrics, paired bootstrap, fit-only
imputation/encoding and exact feature/ablation contracts.
`research/verify_ap_day60_results.py --reproduction research/results/ap_rice_day60_baseline_v1_reproduction`
returned PASS for frozen identities, all 15,690 prediction/role/source-label
matches, 55 split/method diagnostics, 15 independently recomputed metric rows and
artifact hashes. All six result artifacts matched the second full run exactly.

Primary spatial forest MAE 9.038930 versus median 12.372522 q/ha; coarse forest
9.057812 versus 12.381194. Later forest MAE 14.978204 versus median 13.378317;
no-N forest 13.486651. Future forest bias -7.864690 q/ha, interval coverage
0.810185 and mean width 44.071992 q/ha. New-block forest MAE 16.324253 and coverage
0.746753. Temporal paired forest-minus-median MAE CI [-1.828174,4.569413] does
not establish future superiority. App use is not supported by these results.

Priority next steps: collect a correctly defined day-60 input record and fresh
measured harvest outcomes, resolve input/target uncertainty, then freeze a new
development/evaluation plan. Existing app eight-feature synthetic release schema
does not match this model. No app inference, reserved district outcomes, source
files or pre-existing deployment edits were changed.

## Day-60 rice input collection — 25 November 2026

Added frontend/src/pages/RiceDay60.jsx, domain validation/calculation in
src/lib/riceDay60.js and styles/navigation. Data includes field/crop-season and
stable study plot references, observer/source, plot/area verification evidence,
actual transplant date, source-defined context codes and pH provenance. Fertilizer
entries preserve unknown amount/date/grade/type, evidence references and organic
status. Known subtotal is separate from complete documented N60; applications
after the inclusive cutoff and organic N do not enter mineral N60.

Snapshot saving copies field context and inputs, with UTC/local capture dates,
timezone offset and explicitly unverified device clock. Corrections append linked
snapshots. Missing context can be collected honestly, with gap flags. Invalid
physical numeric edits remain recoverable drafts but cannot become snapshots.
Added validated riceDraft/riceDay60 backup collections while retaining legacy v1
workspace support and restoration recovery/remount behavior. Existing inference
contracts and app model releases unchanged.

Defined research/protocol/FRESH_RICE_HARVEST_VALIDATION.md and operator guidance
docs/RICE_DAY60_COLLECTION.md. Target design retains raw measured lots, weighing
method/calibration, planted/harvested area, grain/moisture conventions, snapshot
linkage, assessor/capture times and failure/missingness. Cohort eligibility, farm
grouping, freshness and practical thresholds must be predeclared. Dedicated harvest
entry, independently verified timestamps and registry are subsequent work.

Evidence:
- `npm test` in frontend: 26 tests, 26 pass, 0 fail. Covers cutoff/leap years,
  basal and later applications, unknown/zero distinction, acre conversion, organic
  exclusion, complete-log conflicts, early/late capture, bounds/evidence checks,
  snapshot copying, coordinate verification, malformed backup isolation, real
  browser export round trip and recoverability of invalid numeric drafts.
- `npm run build`: Vite production build passed. Build hook checks/embeds every
  emitted asset in a content-versioned worker (24 URLs, 22 build assets observed).
- Chrome on isolated preview port 4178: 100 kg product * 20% / 2 ha = 10 kg N/ha;
  correcting to 200 kg adds a 20 kg N/ha snapshot and retains the 10 kg original.
  Both survive reload. Real exported JSON copied to browser-fixtures/rice-day60-workspace.json
  and parsed/tested. Pasted restoration replaces a deliberately altered draft,
  restores both snapshots and reports two restored rice snapshots.
- Browser rejects complete mineral logs with blank amount; explicit incomplete
  snapshot retains unknown N. Corrected actual date creates a visible late-entry
  label; all four snapshots remain after reload.
- Found horizontal mobile overflow (526 vs 385px). Compact More navigation and
  explicit brand dimensions fixed it: final document width and scrollWidth both
  385px at the 390x844 viewport. More menu exposes Rice day 60; viewport reset.
- Found blank cached startup when preview stopped. Existing worker only prefetched
  HTML, and preview Vary: Origin prevents normal precache/module request matching.
  Production build now precaches all assets before activation, pairs cached HTML
  with its build, retains a previous build and ignores Vary for same-origin static
  cache lookups. API/scan responses remain excluded. Registration starts without
  waiting for external fonts; workspace utilities show installation status/failure.
  Two worker/build regression tests pass. An initial test fixture path error was
  corrected before the passing test run.
- Final fresh installation on port 4179 shows Offline screens installed. After
  stopping the preview process and confirming HTTP connection failure, Chrome
  reloaded the rice screen, saved a third linked snapshot and reloaded it again.
  This tests unavailable-origin/cache fallback, not full device network isolation.
- Screenshots: artifacts/rice-day60-desktop.jpg, rice-day60-mobile.jpg and
  rice-day60-cached-save.jpg. No reserved research outcomes or actual harvest labels
  were read/created; browser records are explicitly named test records.

Pre-existing deployment edits and course-registration-management were preserved.

## Linked measured rice harvest entry — 16 December 2026

Implemented frontend/src/components/RiceHarvest.jsx within RiceDay60, with a top
shortcut. Added harvest domain validation and observed-weight aggregation in
src/lib/riceHarvest.js. Select the exact saved input snapshot, record stable study
farm/plot/assessor references, dates, harvested footprint/method/evidence, losses,
completion/failure/missing status and all weighing lots. Lots retain gross/tare,
kg/q/tonne units, paddy/milled/other basis, whole-plot/crop-cut/estimate method,
coverage, measured moisture basis/method/evidence, scale checks and condition.

Unknown quantities are retained in incomplete snapshots; missing follow-up does
not yield zero. Complete whole-plot weighed paddy produces observed kg and q/ha
per planted vs harvested hectare. No moisture/milling/cleaning normalization or
standardized training label is inferred. A declared zero-grain failure requires
zero harvested footprint, no lots, loss reason and verification evidence; it is
retained for later independent target building. Estimates and crop cuts withhold
the whole-plot measured aggregate. Invalid measurements also withhold the preview.

New optional riceHarvestDraft/riceHarvests collections are integrated into startup,
backup import/export and recovery. Imports validate exact snapshot references,
unique lots, crop-season root uniqueness and linear same-snapshot correction chains.
Known study plot IDs must match the linked input snapshot. Saves recheck the latest
persisted state before appending. Older workspaces gain empty harvest collections.
Correction/follow-up needs a reason and preserves original capture metadata.

Evidence: `npm test` returned 35 pass, 0 fail. New cases verify mixed unit lot
aggregation (3,000 kg / 2 planted ha = 15 q/ha; / 1.5 harvested ha = 20 q/ha), acres,
pending/failure/missing handling, no fabricated moisture correction, invalid
weights/dates/areas, duplicate lot references, exact linkage, correction conflicts,
deep copies, study identity and backup rollback/restore. Existing rice, backup
and offline-worker tests continue passing.

`npm run verify:rice-harvest` (node build/verifyHarvestRender.mjs) passed: actual
WorkspaceProvider + RiceDay60 render restored input snapshots, saved harvest,
editable lot draft, observed mass and withheld standardized yield. The first SSR
attempt tried loading CommonJS React as a Vite source module and failed; using
normal package imports fixed the verification harness. Production build passes
recorded separately below after final changes.

Browser inventory exposed only IAB and MCP Apps surfaces; creating the local IAB
preview timed out and subsequent inventory returned no attached tabs. Interactive
browser save/reload/layout/offline tests for the new harvest form were not completed;
no screenshot or browser pass is claimed. Existing previous-turn screenshots do
not verify this new UI. Local preview was used only for attempted verification.

Operator guidance and fresh harvest contract now describe implemented collection
and remaining gates: independently verified timestamp receipts, study registry,
measurement review, agreed moisture/cleaning basis and fresh cohort allocation.
App prediction releases and district lockbox data were not changed/read. Existing
deployment edits and course-registration-management were preserved.

Final harvest verification: production build completed successfully (1,967 modules,
22 emitted assets). All 22 assets are present in the generated offline precache.
`npm test`: 35/35 pass; `node build/verifyHarvestRender.mjs`: PASS. Scoped diff
whitespace check passed. The interactive browser limitation remains as stated.

2026-12-17: Implemented daily field workflows and the expanded local farmer notebook. All 52 frontend tests passed. SSR verified restored farm activity and linked harvest inputs through WorkspaceProvider. Local preview HTTP 200. Phone voice, photo, calendar import, file synchronization and live forecast interaction await device testing.
