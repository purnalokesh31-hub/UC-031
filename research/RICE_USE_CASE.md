# Rice use case and data readiness

Audit date: 25 November 2026. Status: proposed product scope for review.

## Recommended prediction use case

An agronomist reviews an Andhra Pradesh Kharif transplanted-rice field at
60 days after transplanting and requests an estimate of its final harvest yield
in quintals per hectare, using only information recorded and available by that
cutoff. Show the prediction date, input provenance, model version and an evaluated
prediction interval. Use the estimate to prioritize field inspection and follow-up
harvest measurement during a controlled pilot.

This is a candidate use case supported by the available dates and management
fields. A usable day-60 dataset and its predictive value have not yet been
established. The current eight-input synthetic model does not implement it.

The work that can start immediately is a retrospective feasibility study on the
AP survey subset. Any day-60 evaluation reconstructed from these surveys is a
historical simulation. Prospective use requires fresh records and validation.

| Contract item | Proposed definition |
|---|---|
| Primary user | Agronomist or agricultural researcher supervising a limited pilot |
| Crop and establishment | Transplanted rice |
| Season and initial geography | Kharif, source-covered Andhra Pradesh locations |
| Unit of prediction | One field in one growing season |
| Prediction cutoff | End of day 60 after the actual transplanting date, day 0 |
| Target | Final harvested rice grain yield, q/ha; survey target `yield_kg_ha / 100` during research |
| Target prerequisite | Confirm paddy versus processed-grain basis and moisture/measurement conventions before matching new harvests to survey labels |
| Operational output | Estimate, evaluated interval, data-quality flags and traceable input snapshot |
| Intended pilot action | Prioritize inspection and collect a matching measured harvest |
| Broader scope requires new evidence | Other states, Rabi, direct-seeded rice, future-season transfer, treatment prescriptions and financial decisions |

Day 60 is a proposed fixed checkpoint, chosen for a feasible historical timing
audit rather than an observed accuracy improvement. An agronomist should confirm
that it is useful before this becomes a finalized modeling protocol.

## What is actually available

The reproducible audit is [audit_rice_readiness.py](audit_rice_readiness.py), with
aggregate results in [rice_data_readiness.json](audits/2026-11-25/rice_data_readiness.json).
No individual coordinates or survey identifiers are written to that report.

| Dataset | Verified local scope | Appropriate role |
|---|---|---|
| App synthetic data | 3,000 rows, including 500 Rice rows | Demonstrate and test software behavior |
| CIMMYT/CSISA field survey v3.1 package, v2 CSV | 45,643 rows, 136 columns; 31,181 meet the existing benchmark filters | Primary source for field-level feasibility analysis |
| AP subset of that survey | 1,744 raw AP rows; 1,463 retained Kharif/transplanted records | Initial geographically focused development cohort |
| Historical district pilot | Manifest reports 544 district-years, 17 historical districts, 1981–82 through 2012–13; 364 development rows | Separate annual district-estimation study |
| ICAR state export | Earlier audit reports state-level data with unresolved provenance/boundary questions | Keep outside field modeling and external-validation claims |

The district pilot's target and spatial scale differ from a field's harvest.
Its inputs include full agricultural-year weather and modern mapped soil proxies.
It cannot validate the app's field-input model or supply a day-60 field label.
Do not pool its outcomes with the field survey. Its reserved outcomes remain
unread and unscored in this audit; only its manifest, protocol and CSV header
were inspected.

The retained survey cohort excludes yields below 0.5 or above 10 t/ha and
zero-N records under the earlier benchmark rules. These filters define a selected
research population. They do not establish performance for crop failures or
zero-fertilizer farming. Before a prospective pilot, distinguish invalid entries
from genuine low yields and report outcome-dependent exclusions explicitly.

The raw survey and codebook MD5 values match the recorded source metadata:
`c7223de8068f16284f3768408f1730a0` and
`64b6b4c91f04504bc9588a916e7a9f79`. All existing filter counts were reproduced.
Filtering follows the earlier benchmark, including target/rate/duration bounds;
the source paper's polygon-membership check has not been reproduced. These are
not independently selected or previously untouched test records.

## AP cohort details

| Check | Finding | Implication |
|---|---|---|
| Retained transplant years | 2017: 13; 2018: 1,234; 2019: 216 | 84.35% are from 2018; weak evidence of season-to-season transfer |
| Survey collections | All 1,463 carry `Dataset=AP` | Cannot use collection-held-out validation inside AP alone |
| Observation IDs | No duplicate `Merged_ID` in the retained AP subset | Does not establish unique farms or independent observations |
| Published coordinate cells | 584, of which 331 contain multiple records | Group spatially; do not split nearby records at random and call them independent farms |
| Core four benchmark inputs | No missing N rate, P2O5 rate, K2O rate or mapped pH | Complete values have not yet been aligned to day 60 |
| Dates | No missing nursery, transplant or harvest date in retained AP rows | Historical cutoff reconstruction is possible to investigate |
| Transplant-to-harvest | 70–232 days; zero harvests on/before day 60 | Day 60 precedes the recorded harvest for this retained cohort |
| Late fertilizer evidence | 300 records have a positive urea dose after day 60 | Whole-season N is an invalid observed day-60 input for those records |
| Positive urea dose timing | No missing timing for positive topdress urea doses | Promising for reconstructing urea history; other N products still require audit |
| Irrigation code | 1,405 rows coded `1`, 58 coded `0` | Confirm coding and timing; subgroup evidence is imbalanced |
| Variety type | 937 Improved, 292 Traditional_Local, 232 Hybrid, 2 missing | Variety type is available; specific cultivar identity is not established |

The source repository says coordinates were truncated to two decimal places.
They represent published approximate locations, not precise plot boundaries or
verified village/farm IDs. Avoid publishing individual locations.

The source article also describes AP sampling that partly targeted villages with
mapped low/medium soil zinc. The retained local subset has not been shown to
represent all AP rice fields. Its geographic coverage and sampling design need
review before making state-wide claims.

Yield labels are largely farmer-reported, with crop-cut measurements in subsets
of some other regions. The harmonized file has no per-record measurement-method
flag. Do not describe AP labels as independently verified crop cuts.

## Input definitions and timing rules

| Current/source concept | Meaning from the local codebook | Treatment for the proposed use case |
|---|---|---|
| `N_kg_ha` | Seasonal applied fertilizer N per hectare | Reconstruct applied N through day 60 from product amounts, N fractions, plot area and application days; retain the seasonal total only for retrospective comparisons |
| `P2O5_ha` | Applied mineral phosphorus expressed as P2O5 kg/ha | Require application timing before using an as-of total; generic P or soil-test P is incompatible |
| `K2O_ha` | Applied mineral potassium expressed as K2O kg/ha | Require application timing before using an as-of total; generic K or soil-test K is incompatible |
| `SoilGrids_phh2o` | Mapped topsoil pH(H2O), 0–5 cm | Label as mapped soil context; do not substitute a field laboratory measurement without evaluation |
| `VARTYPE`, `SOILTEX`, `DCLASS` | Variety category, perceived soil texture and drainage | Candidate contextual predictors after checking definitions and measurement availability |
| `IRRIAVA` | Irrigation availability | Candidate predictor after confirming code and whether it was known at cutoff |
| `TDATE`, `SDATE` | Actual transplant and nursery/direct-seeding dates | Establish timing; check date parsing and consistency |
| `total_precip` | Calendar-year CHIRPS precipitation | Exclude from day-60 inputs; obtain date-bounded weather separately |
| Moisture, temperature, humidity in the app | No matching measurements in the survey | Do not fill with sample defaults; obtain valid time-bounded measurements or omit these features |
| `HDATE`, actual `Field_duration`/`Crop_duration` | Observed harvest date and durations ending at harvest | Use for target/timing audits and eligibility reporting, not as predictors |
| `PFPn` | Yield divided by N rate | Exclude: directly derived from the target |
| N percentage ratios using `Total_N` | Fractions relative to seasonal applied N | Exclude until reconstructed with a denominator known at cutoff |
| Whole-season irrigation/stress/damage summaries | Retrospective season information | Exclude unless a genuinely as-of version is documented |
| Demographic, sale-price, or outcome-derived fields | Unnecessary for this first agronomic task | Exclude |

Count only fertilizer events recorded on/before the cutoff. A missing application
date is unknown timing, not a zero dose. Audit all N sources, not only urea, and
reconcile reconstructed full-season N against the supplied N total with documented
rounding tolerance. Do not assume SSP/TSP/MOP were all applied before day 60 because
the file contains their seasonal totals.

Reported event dates establish when an application supposedly happened. They do
not establish that its amount was captured in a usable record on that day. These
retrospective surveys do not provide the per-event capture timestamps needed to
demonstrate prospective availability. Collect those timestamps in the new pilot.
The forecast also depends on unobserved remaining weather and management. It does
not establish the yield effect of a proposed fertilizer change.

Weather must have both an observation time and an availability time consistent
with forecast issuance. Retrieve only completed, available days before the cutoff,
retain provider/version metadata, and distinguish retrospective revised archives
from data that would actually have been available then. The historical district
weather cache does not supply these field/season windows as-is.

## Existing accuracy evidence

The saved four-input fixed mean ensemble, trained without AP and tested on AP,
has MAE 14.73 q/ha, RMSE 18.90 q/ha and R² −0.441 over 1,463 AP records.
Its 90th-percentile absolute error is 32.74 q/ha. This is poor cross-region transfer,
not an evaluation of an AP-trained day-60 model. That percentile is a descriptive
error statistic, not a calibrated prediction interval.

These results give no basis to claim that adding AP records, changing the model,
or choosing day 60 will solve the error. The cohort has already been explored;
new analyses on it must be labeled development work.

## Evaluation and release gates

1. Record a new day-60 development protocol before fitting. Keep the older district
   protocol and reserved cohorts intact.
2. Check source identities and time validity. An observation ID does not prove farm
   independence. Use approximate-location grouping as a minimum and assess larger
   fixed spatial blocks; do not claim actual farm-disjoint validation without farm IDs.
3. Use chronological evaluation as a complementary development diagnostic. The
   216 AP records from 2019 are a small, already-explored later-year cohort, not a
   fresh final test. Report spatial/year overlap explicitly.
4. Compare training-only median and simple linear baselines with a small number of
   classical models on matched splits. Fit preprocessing inside training folds.
5. Report MAE/RMSE in q/ha, bias, subgroup sizes and errors, and interval coverage
   together with width. Set the practically acceptable error with an agronomist
   before final model selection. A high R² alone is not a release criterion.
6. Collect a fresh AP cohort: timestamped as-of measurements and a later measured
   harvest with area, grain basis, moisture and method recorded. Keep these outcomes
   unavailable until the specification and chosen model are frozen.
7. Validate the prospective cohort before enabling field-facing forecasts. The
   current synthetic release stays a demo until a separate release decision.

## Work to start next

The [day-60 fertilizer and availability audit](DAY60_FEATURE_AUDIT.md) now provides
the reconstruction and remaining gaps. It finds 1,461 usable documented-N rows,
862 identifiable source-accounted P rows and 108 K rows, all identified K values
zero. Only 96 rows have all three identifiable. Fourth-urea amounts are unknown
throughout and two chronology-inconsistent rows are excluded from cutoff values.

Before another training run, close the following items:

- One row per observation, with cutoff derived from TDATE.
- For each candidate input: source column, unit, event date, availability rule,
  missingness and eligibility reason.
- Reconcile all fertilizer products and identify the rows for which cumulative
  N can actually be reconstructed. Decide whether timed P/K can be supported or
  should be omitted from the first candidate model.
- Identify date-bounded weather that must be obtained and verify target grain basis.
- Declare spatial/temporal development splits after checking approximate locations
  and sample counts, without choosing assignments using prediction errors.

A restricted retrospective baseline may omit unavailable P/K/weather, provided
its recorded-slot N definition, proxy inputs and retrospective assumptions are
declared. A complete operational forecast requires the additional data listed in
the audit. Do not shrink to the 96 complete-source-NPK cases by default.

If that audit fails, the current data still support retrospective AP yield
benchmarking. Present that task as harvest-record research rather than calling it
an operational forecast.

## Sources

- [Local survey provenance](data/external/cimmyt_rice_2026/README.md) and
  [variable codebook](data/external/cimmyt_rice_2026/Variable_Details_v2.xlsx).
- [CIMMYT source record v3.1](https://data.cimmyt.org/dataset.xhtml?persistentId=hdl%3A11529%2F10549105&version=3.1): license, coverage, coordinate truncation and file checksums.
- [Source article, author-hosted PDF](https://oar.icrisat.org/12892/1/Nature%20Sustainability_1-12_2025.pdf): survey design and label-measurement limitations.
- [Saved region holdout metrics](results/cimmyt_rice_input_only_20261006/region_holdout_metrics.csv) and [benchmark report](REAL_RICE_INPUT_BENCHMARK_20261006.md).
- [Frozen district pilot plan](protocol/RICE_PILOT_PLAN.md), [lockbox metadata](protocol/rice_pilot_lockbox.json) and [ICAR export audit](audits/2026-09-26/ICAR_STATE_RICE_CSV_AUDIT.md).
