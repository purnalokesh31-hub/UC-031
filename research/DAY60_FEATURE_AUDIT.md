# AP rice day-60 feature availability and fertilizer reconstruction

Audit date: 25 November 2026. Scope: the 1,463 previously explored AP Kharif
transplanted-rice survey records. No model was fitted and no district lockbox
outcomes were read. The original source files remain unchanged.

## Result

Documented mineral nitrogen through day 60 can be reconstructed for 1,461 rows
after excluding two chronology-inconsistent records. The calculation is internally
consistent with supplied seasonal N components, totals and per-hectare rates for
all 1,463 records before the chronology exclusion.

This is **documented source-accounted N**, not verified total nitrogen applied.
The fourth-urea amount is missing in all 1,463 rows. No assumptions about that
missing slot or manure nitrogen have been hidden inside the reconstruction.

| Quantity | Rows identifiable after chronology checks | What remains uncertain |
|---|---:|---|
| Documented mineral N through day 60 | 1,461 | Missing fourth-urea slot, retrospective reporting, actual capture time |
| DAP-derived P2O5 contribution through day 60 | 1,461 | This is one product's contribution, not necessarily total P |
| Source-accounted P2O5 through day 60 | 862 | Untimed SSP/TSP or unspecified compound P grades in the other rows |
| Source-accounted K2O through day 60 | 108 | All 108 identified values are zero; positive K inputs cannot be reconstructed exactly |
| All three above identifiable together | 96 | Not a representative complete-NPK training cohort; fourth-urea/capture caveats remain |

The current eight-input yield form therefore cannot be populated with verified
day-60 N/P/K/weather values from this source. Do not insert zero, a sample default,
or a seasonal total in place of an unknown cutoff value.

## Calculation and reconciliation

The cutoff includes reported applications at day 60 and excludes day 61 onward.
Planting applications are assigned day 0 according to their codebook definition.
For each documented application:

`N contribution (kg/plot) = product amount (kg/plot) × N mass fraction`

`documented N60 (kg/ha) = sum(N contribution for reported day <= 60) / CRLPARHA`

Urea uses N fraction 0.46 and DAP 0.18. NPK, NPKS and other fertilizer use the
source's `N_in_*` fractions, including distinct fractions for other-product doses.
No P or K grade is inferred from a compound's N fraction. Manufacturer grade
references support the standard [urea](https://www.iffco.in/en/urea-fertilizer) and
[DAP](https://www.iffco.in/en/dap-18-46-0) coefficients; these are reconstruction
coefficients, not fertilizer application recommendations.

Checks performed for every row:

- Sum each product family's recorded applications and compare with `UREA_N`,
  `DAP_N`, `NPK_N`, `NPKS_N`, and `OFERT_N`.
- Compare the sum of those components with `Total_N`.
- Divide reconstructed plot N by `CRLPARHA` and compare with `N_kg_ha`.
- Check N through day 60 plus N after day 60 equals reconstructed seasonal N.
- Where P is identifiable from DAP alone, compare full-season reconstructed P
  with the supplied seasonal `P2O5_ha`; likewise verify the identified zero K cases.

All N component/total checks pass the declared absolute tolerance of 1e-6 kg N
per plot. Maximum total-N difference is 5.68e-14 kg/plot, and maximum N-rate
difference is 5.40e-13 kg/ha. These are floating-point differences. Agreement with
source-derived columns establishes arithmetic consistency, not independent field
measurement accuracy or proof of complete fertilizer reporting.

There are 317 records with documented mineral N after day 60, covering urea and
other N-containing products. The earlier 300-row result counted urea only. No
positive standard recorded topdress application has a missing day in this cohort.
One urea event and one other-fertilizer event occur after their respective recorded
harvest dates, affecting two distinct records. Their day-60 quantities are left
blank pending source correction; their dates were not guessed or repaired.

## Why P, K and full N are incomplete

1. **Fourth urea:** all 1,463 amounts are NA. The standard slots already reproduce
   supplied seasonal N, but this does not prove a fourth application was absent.
   Ask whether the slot was not collected for AP, represents non-application,
   or was excluded from the published derived total. The output retains the flag.
2. **SSP/TSP:** 114 rows have a positive recorded amount in at least one product.
   Only seasonal totals are supplied. Their application days are missing. In 81
   isolated SSP cases, the seasonal P column implies a 0.18 P2O5 fraction after
   subtracting DAP. This is a diagnostic of the harmonized data, not a verified
   product grade. Obtain the original grades/conversion formula instead of
   silently selecting a generic SSP coefficient.
3. **MOP:** 1,303 rows have positive amounts and no application days.
4. **NPK/NPKS:** 518 rows use these compounds. Their N fractions are available,
   but P2O5/K2O grades are not explicit. A 15% N product need not be 15:15:15.
   Retrospectively inferring grades from seasonal nutrient totals would use
   information unavailable at cutoff and would not uniquely identify dose grades.
5. **Other fertilizers and organics:** the source's P/K formulas exclude
   unspecified other products. The identified P/K values refer only to its
   defined product set. There are 486 positive organic-product records and 123
   missing amounts; nutrient analysis and application timing are unavailable.
   The organic amount column's name and description also need unit clarification.
   No organic N contribution is estimated in this audit.

Reason counts overlap. For example, an observation can have both untimed MOP
and an unspecified compound grade. Do not add these counts as distinct records.

## What is missing before modeling

| Work | Restricted retrospective development | Full day-60 forecast/pilot |
|---|---|---|
| Fertilizer definition | Explicitly define recorded-slot mineral N; retain the fourth-slot limitation | Resolve fourth-slot semantics and log every actual product, amount, grade, application date and capture time |
| Two chronology errors | Exclude transparently; do not infer corrected dates | Obtain corrections/verification before using the affected records |
| P/K | Omit full P/K predictors when timing/grades are unknown; DAP-P is only a partial contribution | Obtain SSP/TSP/MOP dates and dose-specific compound/other-product grades |
| Weather | A deliberately limited baseline can omit weather | Obtain date-bounded observations available at forecast issuance; annual CHIRPS totals are unsuitable |
| Soil | Mapped pH can be labeled and used as a proxy | Record source/depth/method; do not treat it as a contemporaneous lab test or soil-moisture measurement |
| Context | Variety category, perceived texture/drainage and irrigation codes need explicit encoding and retrospective-availability assumptions | Verify cultivar/management information and record it by cutoff |
| Validation groups | Declare geographic and chronological development splits before fitting; observation IDs are not farm IDs | Obtain verified farm/plot/season identities and an independent cohort |
| Target | Use source-reported yield with its limitations; keep harvest-derived inputs out of predictors | Verify grain basis, moisture, harvested area, measurement method and a later measured harvest |
| Capture time | Label reconstructed cutoffs as historical simulations | Record when each measurement/event actually became available |

Weather and complete P/K are not prerequisites for fitting every possible
baseline. They are gaps in the fuller proposed input set. A limited retrospective
comparison could use documented mineral N60, mapped pH, transplanting calendar
features and carefully defined context after its feature and split protocol is
declared. Missing optional inputs should be omitted explicitly rather than filled
with invented measurements. Do not describe that study as a prospectively
validated operational forecast.

The first modeling action should be to agree the restricted feature definition
and publish the development split assignments. Keep an independent future cohort
for validation. Do not reduce this source to the 96 complete-source-NPK cases or
use a random row split as evidence of farm-level transfer.

## Outputs and reproducibility

- [Per-record reconstruction audit](audits/2026-11-25/day60/ap_day60_fertilizer_audit.csv): 1,463 rows, hashed audit keys, no exact coordinates or direct survey identifiers, no target values.
- [Feature availability table](audits/2026-11-25/day60/feature_availability.csv).
- [Aggregate reconciliation and flags](audits/2026-11-25/day60/summary.json).
- [Reconstruction script](audit_day60_features.py).

The per-record CSV is not a ready-to-fit model matrix. All `audit_*` columns are
diagnostics and forbidden predictors, especially full-season N and post-cutoff N.
The full-day-60-contract flag is false because prospective availability is unverified.
Blank quantities mean unknown or excluded, never zero.

```powershell
.\.venv\Scripts\python.exe -X utf8 research/audit_day60_features.py
.\.venv\Scripts\python.exe -X utf8 -m unittest discover -s research/tests -p test_day60_features.py -v
```

Four cutoff/missingness tests passed. The reconstruction also checks the source
hash, cohort count, per-family totals and all-row arithmetic identities before
writing outputs. Source definitions are in the [local codebook](data/external/cimmyt_rice_2026/Variable_Details_v2.xlsx)
and [source provenance](data/external/cimmyt_rice_2026/README.md).

Follow-up: the [restricted baseline v1 protocol](protocol/AP_RICE_DAY60_BASELINE_V1.md)
now freezes the features, fixed model recipes and exact spatial/chronological
roles before training. It retains 1,461 records and declares the source limitations.
