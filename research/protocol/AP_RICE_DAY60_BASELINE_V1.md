# Restricted AP rice day-60 baseline: frozen development protocol

Protocol ID: `ap-rice-day60-baseline-v1`.
Frozen on 25 November 2026 before fitting or scoring these baseline recipes.
The source has been explored in earlier studies. These are development holdouts,
not an untouched external test or prospective validation.

Machine-readable specification: [protocol.json](ap_rice_day60_baseline_v1/protocol.json).
Exact metadata-only row roles: [assignments.csv](ap_rice_day60_baseline_v1/assignments.csv).
Changes require a new version, with a reason recorded before new scoring.

## Cohort and outcome

- Use the existing AP Kharif transplanted-rice eligibility cohort, then exclude
  the two chronology-inconsistent records identified in the fertilizer audit.
- Retain 1,461 observations: 13 from 2017, 1,232 from 2018 and 216 from 2019.
- Keep the two missing variety categories; encode missingness rather than
  restricting to complete context or the 96 complete-source-NPK observations.
- Target: the supplied `yield_kg_ha / 100`, in q/ha. It is source-reported rice
  yield with unresolved grain/moisture conventions, not a verified paddy target.
- Existing eligibility filters use seasonal target/rate/duration bounds. This
  limits the study population, including crop-failure and zero-N coverage. Do not
  silently reapply those filters to a future prospective evaluation cohort.

The aim is a limited retrospective association/prediction benchmark conditional
on these records and reported inputs. Event and harvest dates are not proof that
the underlying records were captured and available at historical issuance.

## Frozen feature set

Seven source concepts produce four numeric and four categorical model columns:

| Concept | Model columns | Interpretation |
|---|---|---|
| Documented mineral N through day 60 | `n60_documented_mineral_kg_ha` | Recorded source slots only; fourth-urea amount unknown in all records; organic N excluded |
| Mapped pH | `SoilGrids_phh2o` | Static mapped topsoil proxy, not contemporaneous laboratory pH |
| Actual transplanting date | `transplant_doy_sin`, `transplant_doy_cos` | Cyclical day-of-year; no transplant-year predictor |
| Variety category | `VARTYPE` | Categorical, not specific cultivar identity |
| Perceived soil texture | `SOILTEX` | Codes treated as categories, not a continuous measurement |
| Perceived drainage class | `DCLASS` | Categorical |
| Irrigation availability | `IRRIAVA` | Retain source code as a categorical value; no claim of measured irrigation history |

Calendar transform: let `angle = 2*pi*(day_of_year-1)/days_in_year`, where
days_in_year is 365 or 366 for the source transplant year. Emit sin(angle), cos(angle).
The year used in this calculation is not passed to the regressor.

Exclude full P/K, the partial DAP-P contribution, all seasonal and post-cutoff N,
annual precipitation, soil moisture, harvest date/durations, PFPn, organic amount,
IDs, block IDs, raw coordinates, demographic/sale-price fields and every `audit_*`
column. Plot area is used to reconstruct N/ha and is not a standalone predictor.
The known missing fourth-dose flag is constant and must not become a predictor.

No whole-season nutrient value, sample default or future-derived ratio replaces
a missing cutoff input. Do not relabel recorded-slot N as physically complete N.

## Preprocessing and fixed recipes

Fit imputers, encoders, scalers and estimators on fit rows only. Missing numeric
values use fit-partition medians. Missing categories use `__missing__`. Fit a
one-hot encoder on fit rows only, emit dense output, and ignore unseen categories
at transformation time while reporting their counts. Do not impute targets.

| Recipe | Fixed definition |
|---|---|
| Reference | Training-target median; no predictor inputs |
| Ridge | Numeric StandardScaler plus categorical encoding; alpha=1.0, solver=svd |
| Random forest | Numeric imputation plus categorical encoding, no numeric scaling; 300 trees, max_depth=8, min_samples_leaf=10, max_features=1.0, bootstrap=True, seed=20261125, n_jobs=1 |

No hyperparameter search or inner CV is required for these fixed comparisons.
Do not choose new settings after examining outer errors and call them part of v1.
Do not clip predictions or interval endpoints. Report negative outputs if any.

Predeclared N sensitivity: repeat Ridge and forest without the documented N
feature, using identical records, roles and settings. This checks dependence on
the uncertain N reconstruction; it does not establish a fertilizer treatment effect.
Report both feature versions rather than selecting one by outer evaluation scores.

## Primary spatial evaluation

Construct a global grid anchored at latitude=0, longitude=0. Use Decimal arithmetic:
`floor(latitude / 0.1)`, `floor(longitude / 0.1)`. Hash the block indices with the
fixed namespace in the freeze script. There are 214 occupied 0.1-degree blocks.

Allocate complete blocks to five folds. Sort blocks by descending observation
count, breaking ties by their hash. Assign each to the fold with the fewest rows,
then fewest blocks, then smallest fold number. This balances metadata counts
without consulting yield values, predictions or errors. Assignment is independent
of outcomes conditional on the previously fixed, outcome-filtered cohort.

For evaluation fold f: test on f, calibrate on (f+1) mod 5, fit on the other three.
No block is shared between these roles. Each row is tested exactly once.

| Fold | Fit rows | Calibration rows | Evaluation rows |
|---|---:|---:|---:|
| 0 | 876 | 292 | 293 |
| 1 | 877 | 292 | 292 |
| 2 | 877 | 292 | 292 |
| 3 | 877 | 292 | 292 |
| 4 | 876 | 293 | 292 |

This evaluation mixes years and measures spatial transfer in the historical
cohort. It does not simulate a forward forecast. Published coordinates are
truncated, adjacent blocks can be close, no exclusion buffer is imposed, and
blocks are not verified farms or villages. Do not claim complete spatial or farm
independence from this design.

Predeclared sensitivity: repeat the same five-fold rule using a 0.2-degree grid,
which yields 135 occupied blocks. Report both resolutions; do not choose the
resolution with the more favorable error.

## Chronological evaluation and geography shift

Use source transplant year and an additional harvest-date eligibility gate:

| Role | Crop years | Rows | 0.1-degree blocks |
|---|---|---:|---:|
| Fit | 2017–2018, excluding calibration blocks | 998 | 152 |
| Calibration | Earlier-cohort blocks assigned to spatial fold 0 | 247 | 39 |
| Evaluation | All retained 2019 observations | 216 | 29 |

Require the earlier observations' harvest dates to precede the earliest 2019
prediction cutoff. All earlier rows pass: latest harvest 28 February 2019,
earliest later-cohort cutoff 1 June 2019. Actual label capture/availability times
remain unknown, so this is a retrospective simulation rather than a verified
point-in-time replay.

Of the 216 later-year observations:

- 154 occupy 23 blocks absent from the entire earlier cohort.
- 62 occupy six earlier-covered blocks. Within these, 54 are in fit-covered
  blocks and eight are in blocks used only for calibration.

Report all 216, the 154 new-block cases, and the earlier-covered subset separately.
The new-block subset is a joint geographic/time shift diagnostic from the same
predictions, not an independent second experiment. Temporal error is confounded
with geography: do not interpret the overall change as a pure year effect.
The 13 records in 2017 do not support a separate reliable 2017-only training study.

## Intervals, metrics and comparison rules

After each estimator is fitted, use its separate calibration rows to compute
absolute residuals. For a nominal 90% split-conformal interval, take the 1-based
order statistic `ceil((n_cal+1)*0.9)`. If that exceeds the calibration count,
report intervals unavailable. Never refit on calibration rows before scoring.
Report observed interval coverage and mean width. Spatial clustering and time
shift prevent asserting nominal coverage guarantees here.

Primary metric: MAE in q/ha. Secondary metrics: RMSE, R2, mean(prediction-actual)
bias, empirical 90% coverage and mean interval width. For spatial CV, pool the
once-per-row evaluation predictions and report their metrics; additionally report
each fold and equal-block-weighted MAE. Do not average fold R2 and call it pooled R2.

Report sample sizes and errors by year, variety, irrigation code and missing or
unknown categories. Small subgroups, especially 2017, need descriptive reporting.
For temporal results also report the geography strata above.

Use 1,000 paired block-bootstrap replicates, seed 20261125, for descriptive 95%
percentile intervals around MAE differences against the median control. Resample
whole evaluation blocks and preserve method pairing. These intervals condition
on fitted models; they do not establish independent-source validity or account
for every source of model-selection uncertainty.

Report every frozen recipe and N ablation. No automatic winner promotion follows
from this comparison. Practical acceptable error and a fresh measured-harvest
validation cohort remain prerequisites for a field-facing release.

## Freeze and verification

The JSON stores source identity, canonical-LF hashes of reconstruction code,
audit inputs, freeze code and assignment CSV, plus exact recipes and counts.
Assignments contain hashed row/block identifiers and role metadata, not yields,
exact coordinates or model scores. The original district lockbox is separate.

```powershell
.\.venv\Scripts\python.exe -X utf8 -m unittest discover -s research/tests -p test_ap_day60_protocol.py -v
.\.venv\Scripts\python.exe -X utf8 research/freeze_ap_day60_baseline.py --freeze
```

Five tests cover metadata-row order and outcome independence, spatial isolation,
test coverage, unavailable earlier labels, Decimal boundaries and refusal to
overwrite frozen artifacts with changed content. The freeze script validates
the real-cohort roles before writing. Repeating the same freeze is idempotent;
changed contents require a new protocol version. No model was fitted or scored.
