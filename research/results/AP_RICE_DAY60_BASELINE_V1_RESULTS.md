# Restricted AP rice day-60 baseline: results and app readiness

Run date: 25 November 2026. Protocol: `ap-rice-day60-baseline-v1`.

**Decision: retain as a research benchmark. Do not promote into app inference.**
Spatial results show useful historical predictive signal. The later-year test
does not demonstrate an improvement over the median reference on the primary
metric, and prediction intervals under-cover later outcomes. There was no tuning,
protocol change or automatic model selection after seeing these results.

## What ran

All 1,461 retained AP Kharif transplanted-rice observations were used under the
[frozen protocol](../protocol/AP_RICE_DAY60_BASELINE_V1.md). Inputs are documented
mineral N through day 60, mapped pH, cyclic transplant date, variety category,
soil texture, drainage and irrigation code. Ridge/forest also ran without N.
The target is source-reported yield in q/ha (one quintal = 100 kg).

There were 44 estimator fits plus 11 fitted-median references: five methods in
each of ten spatial folds and one chronological split. Preprocessors and models
were fitted only on fit rows. Calibration residuals set the finite-sample 90%
interval radius. No calibration or test rows were used to refit models. No model
files were exported, and the active app release was not changed.

## Primary results

MAE is mean absolute error: lower is better. It is not percentage accuracy or a
bound on the error of an individual prediction. All entries below are in q/ha.

| Method | Spatial 0.1° MAE | Spatial 0.2° MAE | Later-year MAE | Later-year RMSE |
|---|---:|---:|---:|---:|
| Median reference | 12.37 | 12.38 | **13.38** | 18.66 |
| Ridge | 11.13 | 10.99 | 16.52 | 19.31 |
| Random forest | **9.04** | **9.06** | 14.98 | 17.44 |
| Ridge without N | 11.07 | 10.97 | 16.02 | 18.74 |
| Random forest without N | 9.60 | 10.05 | 13.49 | **16.29** |

Spatial MAE pools each record's single held-out prediction across five folds.
The later-year test contains 216 observations from 2019; fitting used 998 and
calibration 247 earlier observations. These evaluations answer different questions:
the spatial experiment mixes years, while the chronological one extrapolates from
earlier crops and changes geographic composition.

Random forest reduces primary spatial MAE by 3.33 q/ha, or 26.9%, relative to the
median reference. Its paired block-bootstrap 95% descriptive interval for the MAE
difference is [-4.44, -2.28] q/ha (negative favors the forest). Coarse-grid results
are similar: a 3.32 q/ha reduction, interval [-4.57, -2.16]. Equal-block-weighted
MAE is 9.19 versus 12.69 at 0.1°, and 9.57 versus 13.69 at 0.2°.

In the chronological test, forest MAE is 1.60 q/ha worse than the median; its
paired interval is [-1.83, 4.57]. Without N, the difference is +0.11 q/ha,
interval [-3.24, 3.09]. These wide intervals do not establish superiority or a
precise ranking on future data. Although the no-N forest has lower RMSE, MAE was
predeclared primary; do not switch the selection criterion after seeing scores.

Forest R² is 0.409 in the primary spatial evaluation but -0.157 chronologically;
the no-N forest is -0.009 chronologically. Negative R² means greater squared
error than the constant *evaluation-target mean* diagnostic. That diagnostic
uses held-out outcomes and is not the fitted-median reference used in comparisons.

## Intervals and underprediction

| Method | Spatial 0.1° coverage | Later-year coverage | Later-year mean interval width | Later-year bias |
|---|---:|---:|---:|---:|
| Median reference | 89.5% | 83.3% | 59.31 | -9.23 |
| Ridge | 88.6% | 54.6% | 41.32 | -9.82 |
| Random forest | 89.7% | 81.0% | 44.07 | -7.86 |
| Ridge without N | 88.5% | 61.6% | 41.21 | -9.51 |
| Random forest without N | 90.4% | 79.6% | 42.05 | -6.46 |

Coverage refers to nominal 90% intervals; bias is mean(predicted minus actual),
in q/ha. A 44.07 q/ha total width is about 4.41 tonnes/ha. This is broad, yet the
forest still misses about 19% of later outcomes. It systematically underpredicts
later yield by about 0.79 tonnes/ha. Its later absolute error exceeds 26.06 q/ha
for roughly 10% of observations. No negative predictions or interval endpoints
occurred; no clipping was applied.

Coarse-grid forest interval coverage is 88.5%, with mean width 38.27 q/ha. Spatial
aggregate coverage near 90% is not a guarantee under future geographic/year shift.
For example, the 2019 subgroup within the mixed-year primary spatial evaluation
already has only 83.8% forest coverage and MAE 11.00 q/ha.

## Geography, categories and nitrogen

| 2019 subset | Rows / blocks | Median MAE | Forest MAE | Forest without N MAE | Forest coverage |
|---|---:|---:|---:|---:|---:|
| New to all earlier blocks | 154 / 23 | 16.13 | 16.32 | 15.26 | 74.7% |
| Earlier-covered blocks | 62 / 6 | 6.55 | 11.63 | 9.07 | 96.8% |

The covered subset includes 54 fit-covered observations and eight in blocks used
only for calibration. Neither subset is an independent replication. Failures
also occur in covered blocks; geographic novelty alone does not explain them.
Geography and year effects cannot be separated with these data.

Removing N worsens forest spatial MAE but improves chronological MAE. Ridge barely
benefits spatially from N. This suggests that the usefulness of the recorded N
feature is unstable across these evaluations; it does not show that N caused the
shift, nor that fertilizer should be reduced. No treatment effect is estimated.

Some descriptive shift is visible: mean yield is 56.77 q/ha in 2018 and 63.59 in
2019. Median documented N is 116.63 kg/ha in chronological fitting versus 102.30
in testing; mapped pH medians are 6.7 and 6.9. These are different populations,
not proof of a specific agronomic cause. Only 13 observations are from 2017.

There are no unseen categorical values in the chronological test. In primary
spatial testing, the two missing-variety records also have categories unseen in
their fit partition. Their forest MAE is 15.42 q/ha, too few records to infer
missing-input reliability. Irrigation code 0 has only 58 observations versus
1,403 for code 1. Detailed year, variety, irrigation and missing/unknown-category
results are retained, including sample sizes. Do not generalize to other regions,
seasons, establishment systems or category populations from these scores.

## Work required before app use, in priority order

1. **Fix the prediction input contract and record evidence at day 60.** The app
   currently expects N/P/K, pH, moisture, temperature, humidity and rainfall.
   This model requires dated applied-fertilizer records and context categories.
   Generic N cannot silently stand for documented applied N through day 60; soil
   nutrient tests and fertilizer application quantities are different inputs.
   Add actual transplant date, application date/product/amount/area, source grades,
   category definitions and capture timestamps. Preserve unknown values. Current
   generic N input caps at 300 kg/ha while retained documented N reaches about
   392; design model-specific validation rather than blindly changing the cap.

2. **Obtain trustworthy prospective outcomes from the intended app population.**
   Record verified field identities/locations, grain basis and moisture convention,
   harvested area and measured yield. Keep a genuinely fresh later-season cohort
   separate before model changes. The current source was already explored and
   filtered using outcome/seasonal values; it cannot validate failures or excluded
   populations. Event dates do not establish historical record availability.
   Agree a practically acceptable error and interval width before new evaluation.

3. **Resolve nutrient and context uncertainty.** Fourth-urea quantities are unknown
   for every source row; organic N is not reconstructed. Full P/K needs missing
   timing/grades, so do not fill it with zero. Mapped pH is not a current field
   measurement. Date-bounded weather, water management and better variety identity
   are candidates for a new protocol if collected before issuance. Do not infer
   their benefit from the current comparisons or add post-cutoff observations.

4. **Address future-year error and interval failure using new development data.**
   Diagnose location/year/management shifts, compare the N versions and recalibrate
   using representative earlier data. Define fallback/abstention for unsupported
   inputs. Freeze a new protocol before further experiments; repeated optimization
   on the 216 records makes them development data, not a fresh test. Widening old
   intervals alone would not establish reliable field predictions.

5. **Build a separate app integration only after validation gates pass.** The
   current service enforces its existing eight-feature schema and classical/quantum
   release contract. This benchmark is an ordinary regression comparison with a
   different schema. It needs its own versioned preprocessing/model/calibration
   bundle, supported-domain rules, unit and category validation, evidence-backed
   model card, honest interval wording, monitoring and rollback. Existing frontend
   exports describe synthetic calibration; those labels cannot carry over to this
   survey benchmark. Offline inference would require an explicit packaging design;
   cached screens alone do not make a new model runnable offline.

Start with items 1 and 2. More complex modelling on the same source cannot repair
unknown inputs or provide independent evidence of future app accuracy.

## Reproducibility and verification

Implementation: [runner](../run_ap_day60_baseline.py) and
[independent results verifier](../verify_ap_day60_results.py).
Results: [metrics](ap_rice_day60_baseline_v1/metrics.csv),
[per-fold metrics](ap_rice_day60_baseline_v1/fold_metrics.csv),
[subgroups](ap_rice_day60_baseline_v1/subgroups.csv),
[paired comparisons](ap_rice_day60_baseline_v1/comparisons.csv),
[test predictions](ap_rice_day60_baseline_v1/predictions.csv),
[fit/calibration diagnostics](ap_rice_day60_baseline_v1/diagnostics.json),
[run identity and artifact hashes](ap_rice_day60_baseline_v1/run.json).
A second full run is retained in `ap_rice_day60_baseline_v1_reproduction`.

Environment: Python 3.12.13, scikit-learn 1.5.0, NumPy 1.26.4, pandas 2.2.2.
The machine-readable run manifest is authoritative for exact versions.

```powershell
.\.venv\Scripts\python.exe -X utf8 -m unittest discover -s research/tests -p test_ap_day60*.py -v
.\.venv\Scripts\python.exe -X utf8 research/run_ap_day60_baseline.py --output research/results/NEW_EMPTY_RUN_DIRECTORY
.\.venv\Scripts\python.exe -X utf8 research/verify_ap_day60_results.py --reproduction research/results/ap_rice_day60_baseline_v1_reproduction
```

All ten tests passed. They cover freeze consistency, exact feature columns,
fit-only preprocessing, unknown categories, exclusion of N in the ablation,
finite-sample conformal ranking, hand-calculated metrics, paired bootstrap and
the original spatial/temporal protocol invariants. The independent verifier
checked all 15,690 test predictions against source labels and exact frozen roles,
55 split/method diagnostics, all 15 aggregate metric rows using separate metric
functions, and all artifact hashes. All six result artifacts reproduced identically
in the second full run; timestamps in the two run manifests naturally differ.

An initial pre-fit check exposed Python integer year keys versus JSON string keys.
The runner now compares JSON-normalized specifications, with a regression test.
Frozen files were not modified. The separate historical district lockbox was
not opened, and existing app model artifacts and deployment edits were untouched.
