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

Next work: agree a restricted retrospective feature definition and grouped/
chronological development protocol. Resolve fourth-dose semantics and chronology;
full P/K needs missing dates and grades. Date-bounded weather, verified target
basis, capture timestamps and a fresh independent cohort remain outstanding for
the fuller prospective forecast. Current records have already been explored.

Preserve pre-existing deployment edits and course-registration-management.
