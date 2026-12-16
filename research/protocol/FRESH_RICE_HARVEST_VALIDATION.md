# Fresh measured rice harvest: collection and validation contract

Defined 25 November 2026. This is a collection design, not a completed field study
or evidence that the current baseline is ready for app use. Agree the target
convention, measurement procedure, acceptable errors and cohort allocation before
recruiting the independent evaluation cohort or examining its outcomes.

## Intended population and unit of observation

Start with Andhra Pradesh Kharif transplanted rice, matching the restricted
research use case. One observation is one identified rice plot in one crop season.
Record unsupported seasons/establishment systems honestly, but evaluate them
separately under a new protocol. Do not infer a field boundary from phone location.

Give each physical plot a stable study plot ID across seasons and devices, plus
a study farm/holding ID so related plots and repeat seasons can be grouped. Use
study IDs rather than personal contact information in model datasets. Record
recruitment date, eligibility, district/village, independently checked coordinates
or boundary, location method/accuracy and verification evidence. Maintain the
consent and contact register separately, with the study team's agreed access rules.

The app's field UUID and typed crop-season reference identify local records.
They do not independently establish that two records represent different farms.
The new stable study plot field supports cross-device linkage; the study registry
must resolve duplicate plot/farm identities before allocating evaluation groups.

## Link every harvest to the exact day-60 record

Required linkage fields:

| Field | Requirement |
|---|---|
| Harvest record ID | Unique, never reused for another observation |
| Stable study plot ID and farm/holding ID | Verified in the study registry |
| App field UUID and crop-season reference | Exactly match the input record |
| Day-60 snapshot ID | Explicit foreign key; do not link to whichever draft is current |
| Snapshot export receipt/hash | Independent receipt before outcome measurement; retain original exported bytes |
| Actual transplant date and cutoff | Cutoff is transplant date plus 60 calendar days, inclusive |
| Capture/receipt timestamps | Keep device timestamp, timezone, server or independent study receipt, and verification method |
| Correction linkage | Keep original and corrected records, reason, author and times; never overwrite silently |

Freeze the prediction inputs at issuance. If a future model is evaluated, also
retain its release ID, feature contract version, issued prediction, interval,
issuance timestamp, and any missing-input/unsupported-domain flag **before** harvest.
Late-entry snapshots are useful development records, but cannot count as proven
prospective day-60 captures. A snapshot captured before day 60 is an early record;
complete collection through day 60 still needs a cutoff snapshot. Using device
clocks or JSON exports alone does not provide tamper-proof historical availability.

## Measure harvest lots, not just a final typed yield

Keep a child record for every distinct harvest lot or collection pass.

| Measurement | Required raw fields and evidence |
|---|---|
| Harvest timing | Actual date/time or date range; measurement timestamp; capture timestamp; assessor ID |
| Product basis | Unmilled paddy versus milled rice versus other; do not silently mix them |
| Raw grain mass | Gross and tare, net mass, kg/q/tonne unit, scale/device ID, scale check/calibration reference and weighing evidence |
| Measurement method | Whole-plot weighed harvest, crop-cut sample, farmer estimate or other; keep each method distinct |
| Moisture | Measured percentage, wet/dry basis, instrument/method, time, sample/lot ID and evidence; unknown stays null |
| Grain condition | Cleaning/impurity treatment, drying stage and handling; record measured adjustments rather than guessed deductions |
| Coverage | Which part/pass of the plot produced the lot; unique lot ID to prevent duplicate aggregation |
| Assessor and review | Collector ID, source/evidence references, independent reviewer and review status |

Do not assume a fixed bag weight unless it was verified for that lot. Keep scale
readings and conversion factors. A farmer's estimate can be retained for context,
but must not be labelled a measured evaluation outcome.

## Measure both planted and harvested area

Required plot-season fields:

- Planted rice area at issuance, unit, measurement method/date and evidence.
- Actual harvested footprint, unit, measurement method/date and evidence.
- Unharvested or damaged area, reason, and whether any grain was recovered there.
- Whether all harvest passes are complete, pending, lost to follow-up or not
  harvested; record crop failure explicitly with verification evidence.

For the proposed app forecast, define the preferred target as **total recovered
unmilled-paddy mass on the agreed moisture/cleaning basis divided by planted rice
area at issuance**. This represents production per originally planted hectare and
retains losses. Report production per actually harvested hectare separately;
the two denominators answer different questions. Finalize this target choice with
the study's agronomist before collection. The source survey's grain/moisture basis
is unresolved, so its label cannot be assumed equivalent to this proposed target.

Do not sum the same field area repeatedly when several lots come from the same
footprint. Store lots separately and use the verified plot-season denominator once.
If crop-cut sampling is used instead of whole-plot weighing, predeclare a separate
sampling protocol and evaluation stratum; it is not the same observed whole-plot
outcome. Partial harvests remain pending until all passes are accounted for.

## Derive a standardized target only when its basis is known

Choose one reference moisture convention with the field team; no universal value
is assumed here. Store the chosen percentage and formula version with the target.
Never infer milling recovery, moisture or impurities from the desired yield.

After independently reviewed unit/basis conversions:

`yield_q_ha = total_standardized_paddy_kg / 100 / planted_rice_area_ha`

Also retain raw lot masses, raw moisture, raw areas, all conversion factors,
standardized mass, denominator choice, target-builder version and review flags.
If a required mass/area/moisture/basis component is missing, the standardized target
is unavailable. Do not impute it from the prediction. A verified complete crop
failure may have a true zero recovered harvest; a missing visit or missing weight
is not zero. Do not exclude failures merely to improve apparent model accuracy.

## Keep post-cutoff explanations separate from predictors

At follow-up, record later fertilizer/irrigation, pest/disease damage, lodging,
flood/drought and harvest losses with dates and sources. They can explain errors,
but must not be passed into a day-60 forecast. Likewise keep harvest date, eventual
crop duration, full-season weather and total-season fertilizer out of the frozen
input matrix. New weather features would require verified date-bounded collection
and a new development protocol.

## Evaluation cohort design and release gates

1. Enrol the intended population before knowing outcomes. Log every enrolled
   field-season, including failure, withdrawal and missing follow-up reasons.
   Include geographic and irrigation/variety diversity; do not recruit only good
   plots or familiar villages. Avoid the current source's outcome-based filters.
2. Separate new development/calibration records from independent later-season
   evaluation records. Allocate by verified farm/plot groups and chronology before
   fitting or label review. Keep repeat observations of the same farm together.
   Predeclare covered-location and genuinely new-location strata, buffer decisions,
   correction policy and who may access evaluation outcomes.
3. Specify acceptable MAE in q/ha, bias, useful interval width and observed 90%
   interval coverage before evaluation. Use the median reference as a comparator,
   paired farm/block uncertainty and sample-size reporting. Retain separate
   missing-input, irrigation, variety, geography and measurement-method reports.
4. Determine sample size from the agreed acceptable MAE improvement, expected
   residual variability, farm clustering and anticipated follow-up loss. No
   arbitrary row count can guarantee sufficient evidence. Ensure enough independent
   groups in the key strata; 216 historical later-year rows did not establish
   reliable future performance.
5. Lock model/preprocessing/calibration and issued outputs before reviewing fresh
   evaluation outcomes. Evaluate once under the published protocol. Changes made
   after seeing failures need new development and a new independent cohort.
6. Release only after target/input integrity checks and predictive criteria pass,
   with explicit scope, unsupported-input handling, monitoring and rollback.

Implementation update, 16 December 2026: the app now provides local linked harvest
entry, multiple weighing lots, completion/failure/missing status, evidence references,
observed-basis mass/yield aggregation and append-only follow-up records in backups.
It deliberately withholds a standardized validation target and does not treat
records as independently reviewed. Central study registration, independent timestamp
receipts, uploaded evidence verification, finalized moisture/cleaning conventions,
target standardization and independent cohort allocation remain subsequent work.
Generic app harvest logs remain separate from this rice validation collection.
