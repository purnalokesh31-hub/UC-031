# Current state

Step 1 stability pass implemented and verified on 25 November 2026.

Evidence: JOURNAL.md and STABILITY_TESTS.txt. Backend suite: 25 passing tests.
Frontend production build passed. Isolated live HTTP startup/inference check passed.

Disease feedback now supports review only; automatic retraining cannot mutate models.
Model files and the active release pointer were not changed.

Backup/offline follow-up completed: validated restoration, preserved recovery copies,
restored-draft remounting and per-screen error boundaries. Nine frontend tests and
the production build passed. Chrome checks verified restoration, reload persistence,
offline cached screens/drafts, uncached-screen recovery, and reconnect/reload.
File selection remains blocked by the extension permission; pasted-JSON restoration
was exercised instead. See JOURNAL.md for exact evidence and limits.

Step 2 audit completed. Proposed scope: AP Kharif transplanted-rice yield forecast
at day 60 after transplanting for an agronomist pilot. See research/RICE_USE_CASE.md.
Reproduced 31,181 eligible survey rows, including 1,463 AP rows; 300 AP records have
urea applied after day 60. Whole-season N cannot be treated as an as-of-day-60 input.
No new training or deployment, and no district pilot reserved outcomes read/scored.

Day-60 reconstruction completed. See research/DAY60_FEATURE_AUDIT.md and the
outputs under research/audits/2026-11-25/day60. Documented N60: 1,461 rows after
two chronology exclusions. Source-accounted P60: 862; K60: 108 (all zero); joint:
96. All five N components, total and rate reconcile; four cutoff/missingness
tests pass. Missing fourth-urea amounts remain explicitly unknown for all rows.

Restricted baseline v1 is now frozen in research/protocol/AP_RICE_DAY60_BASELINE_V1.md
and protocol/ap_rice_day60_baseline_v1. It retains 1,461 rows with seven source
concepts; fixed median, Ridge and random-forest recipes, plus no-N comparisons.
Spatial evaluation uses five grouped folds at 0.1 degrees, with a predeclared
0.2-degree sensitivity. Chronological roles: 998 fit, 247 calibration, 216 test.
Of the 2019 test rows, 154 are in blocks absent from the earlier cohort.
Five protocol tests, full-cohort isolation checks and frozen hashes passed.
Frozen comparisons have now run, with no tuning: 44 estimator fits and 11 median
references. See research/results/AP_RICE_DAY60_BASELINE_V1_RESULTS.md. Forest
spatial MAE 9.04 q/ha versus median 12.37; coarse-grid forest MAE 9.06. Later-year
forest MAE 14.98 versus median 13.38; no-N forest 13.49. Future forest interval
coverage only 81.0%, 74.7% on new blocks; mean future bias -7.86 q/ha.
Ten tests passed. Independent verification checked 15,690 prediction/role/label
matches, 55 diagnostics, 15 aggregate metric rows and artifact hashes. A second
full run reproduced all six result artifacts identically. App model unchanged.
Next work: define dated day-60 input collection and a fresh measured-harvest
validation cohort before developing a new protocol or app integration. Do not
promote the current benchmark: future MAE/coverage do not establish reliability.
Fourth-dose semantics, full P/K dates/grades, date-bounded weather, verified target
basis, capture timestamps and a fresh independent cohort remain outstanding.
Current source records have already been explored; results are development evidence.

Preserve pre-existing deployment edits and course-registration-management.

Day-60 collection implemented locally: Rice day 60 navigation/screen; field-season,
stable study plot/observer/source, date/area evidence, source-defined categories,
pH provenance and dated fertilizer applications. Unknowns preserved, complete log
validation, inclusive mineral N cutoff, no organic N inference. App baseline not
connected to inference. Drafts plus append-only linked snapshots round-trip in
backups; old v1 backups remain readable. Early/on-time/late capture is device-clock
metadata, not independent prospective verification. See docs/RICE_DAY60_COLLECTION.md.

Fresh measured harvest requirements defined in
research/protocol/FRESH_RICE_HARVEST_VALIDATION.md: exact snapshot/farm/plot linkage,
lots, weights, scale checks, planted/harvested area, grain/moisture basis, failures,
missingness and a fresh grouped later-season cohort. Harvest UI, independent
receipts and study registry remain next implementation work.

Verification: 26 frontend tests pass; production build passed. Browser verified N
10->20 kg/ha original/correction history, reload, backup restoration and draft
replacement, incomplete/late labels, narrow layout (385px no horizontal overflow).
Found and fixed cached-startup failure: complete build asset precache, versioned
HTML/asset pairing, Vary: Origin matching for static files, immediate registration
and visible installation status. After fix, server-stopped reload/save/reload passed
on isolated port 4179. Screenshots: artifacts/rice-day60-*.jpg. Full network/device
disconnection was not simulated; the test stopped the local preview server.

16 December 2026: linked measured-harvest entry implemented below Rice day 60.
Exact snapshot linkage; study farm/plot/assessor; completion/failure/missing status;
harvest footprint/evidence; multiple distinct gross/tare lots, unit/basis/moisture,
scale checks and evidence. Whole-plot observed paddy kg and q/ha use one planted
and one harvested denominator; no moisture/milling conversions or standardized
validation labels. Failures retain explicit evidence; missing never becomes zero.
Drafts and append-only corrections round-trip via riceHarvestDraft/riceHarvests.
Duplicate crop-season roots, branches and broken snapshot references are rejected.
35 tests pass and actual provider/page SSR integration passes. Browser preview
failed to attach; interactive layout/save/offline checks for this new form remain
unverified. See JOURNAL.md and docs/RICE_DAY60_COLLECTION.md for commands/limits.
Next work: interactive browser checks, independent study registration/timestamp
receipts, evidence review and agreement on target moisture/cleaning convention.
