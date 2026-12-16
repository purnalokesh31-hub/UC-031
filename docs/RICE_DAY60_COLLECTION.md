# Using the day-60 rice collection screen

Open **Rice day 60** in the main navigation, or **More → Rice day 60** on smaller
screens. Add a field in My fields first. This screen collects input evidence for
future validation; it does not call the experimental baseline or replace the
existing synthetic-data yield analysis.

1. Select the field and assign one crop-season reference. Add state/district,
   a stable study plot reference, observer and source. Check field identity and
   coordinates against the real plot. Device location alone is not verification.
2. Enter the actual transplant date, season and establishment method. Confirm
   planted rice plot area and units rather than assuming the entire saved field
   carries rice. The cutoff is transplant date plus 60 calendar days.
3. Record variety/cultivar, perceived soil texture and land/drainage class,
   irrigation availability, and pH with its source/date/evidence. Unknown stays
   unknown. The texture/drainage categories follow the source codebook; laboratory,
   meter and mapped pH remain distinct. Post-cutoff pH is flagged as unavailable
   at issuance, even when retained as later context.
4. Add each actual fertilizer application, including basal applications. Record
   product, mineral/organic/unknown type, actual date, product mass in kg, N grade
   as percentage by mass, grade source and evidence reference. Amounts apply to
   this recorded rice plot. Do not enter a soil-test N value or a fertilizer plan.
   No standard grade is silently assumed. For liquid products without a verified
   mass conversion, leave kg unknown and explain the original amount in notes.
5. Declare the mineral log complete, confirmed no mineral applications, or
   incomplete/unknown. A complete declaration with missing mineral details is
   rejected. Before day 60, keep it incomplete because later applications are not
   yet known. Organic N is never inferred. After-cutoff events are retained and
   excluded from the cutoff N calculation.
6. Save a snapshot on day 60. Save incomplete records honestly if evidence is
   missing. Saved snapshots retain field/coordinate context, inputs and device
   capture times. Continue/correct adds a new linked snapshot; it does not modify
   earlier captures. Before/on/after-cutoff labels remain visible after reload.
7. Check the workspace save status and export a workspace backup. The separate
   snapshot export supports study linkage; restore uses a **full workspace backup**,
   not an individual snapshot export.

## Calculation and unknowns

For each known mineral application on or before the inclusive cutoff:

`kg N = kg product * N_percent / 100`

Sum these amounts and divide by the recorded planted rice area in hectares.
Acres convert using 1 ha = 2.471053814671653 acres. Basal applications are included.
The known subtotal is shown separately; the complete documented N60 value is
unknown unless the mineral log is explicitly complete/confirmed none and its
relevant entries are resolved. Blank quantity is unknown; an explicitly recorded
zero is zero. The screen does not reconstruct P/K or total organic N.

Evidence references identify documents/photos/records held by the collector;
files are not uploaded or independently verified by this implementation. Collection
gap flags are descriptive, not a certificate that a row is fit for model inference.

## Storage, recovery and offline use

The existing device workspace now includes optional `riceDraft` and `riceDay60`
collections. Older v1 backups load with empty rice collections. New rice drafts
and snapshots are validated on startup, cross-tab reads and restoration. Malformed
rice records reject a restore before replacing saved data. Successful restoration
preserves the previous workspace and remounts forms, including the rice draft.

Drafts save as you type. Completed snapshots are append-only through this UI;
local JSON and the device clock can still be modified outside it. Independent
timestamp receipts and a controlled study registry are required for prospective
evaluation. There is no central synchronization or server-backed study submission.

Production builds now install a complete, content-versioned app shell before it
becomes active, including the rice screen's code. Cached HTML stays paired with its
matching assets; one previous build is kept for open tabs. API/scan responses are
not cached. Local collection does not need an inference/weather API. First install
or a changed build requires a connection and a successful shell installation;
browser storage/cache availability and quota still apply. A storage failure is
shown by the workspace status; export the in-memory workspace before closing.
Backups contain any entered plot coordinates and evidence references, so keep them
with the field study's data records.

## Fresh harvest follow-up

The complete [fresh harvest validation contract](../research/protocol/FRESH_RICE_HARVEST_VALIDATION.md)
defines exact snapshot linkage, independently measured harvest lots and areas,
grain/moisture basis, failure/missingness handling and fresh evaluation design.
The screen now includes **Record the rice harvest** below the day-60 snapshots,
with a shortcut near the top. This saves a separate linked harvest record; generic
harvest feedback linked to synthetic predictions remains separate. Independent
timestamps, a controlled study registry and standardization/review remain outstanding.

## Linked harvest entry (16 December 2026)

Choose the exact saved day-60 snapshot, then record the study farm/plot references
and assessor. A known study plot ID must match its input snapshot. Select incomplete,
complete, confirmed no-grain crop failure or missing follow-up. Record the status
date and actual harvested footprint with method/evidence. This is one footprint
across all passes; it must not be repeated for each weighing lot.

Add one distinct lot for each weighing pass: reference, harvest and measurement
dates, plot/pass coverage, measurement method, gross and tare weights in the same
unit, grain basis, scale/check/evidence, measured moisture and its basis/method,
grain condition and assessor. Explicit zero tare means the scale already gave a
net grain reading. Unknown tare remains blank. Preserve sample crop cuts and farmer
estimates as their own methods rather than claiming whole-plot measured production.

For complete whole-plot weighed unmilled paddy, the app sums net kg and shows
observed-basis q/ha using (a) the linked planted area and (b) the harvested footprint.
It applies no moisture, cleaning or milling conversion. Standardized validation
yield remains unavailable. Missing weights/completion and unsuitable measurement
or product bases withhold the aggregate. A no-grain failure is explicitly retained
with evidence; the app does not create a standardized zero target automatically.

Partial harvests retain known lots as incomplete. Missing follow-up requires a
reason and cannot become zero. A completed record requires dates, quantity evidence
and scale checks for measured weights. Every correction/follow-up adds a new record
and reason, preserving the original. Continue the latest record rather than creating
another copy for the same field/crop season; the exact input snapshot link is fixed.

`riceHarvestDraft` saves editable progress; `riceHarvests` stores captured records.
Workspace export/restoration preserves them and rejects orphaned references,
duplicate season roots and conflicting correction chains. Old workspaces default
to empty harvest collections. Individual harvest exports are evidence copies;
use a full workspace backup for restoration. Capture times remain unverified device
times. Local records do not automatically enter model training or certify validation.
