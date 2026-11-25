"""Freeze metadata-only AP baseline assignments before fitting any models.

Run without flags to inspect counts; --freeze writes immutable protocol files.
Yield is used only by the previously fixed source eligibility function. No yield
value enters block construction, fold allocation, role assignment or summaries.
"""
import argparse
import csv
import hashlib
import io
import json
from collections import Counter, defaultdict
from datetime import date, timedelta
from decimal import Decimal, ROUND_FLOOR
from pathlib import Path

from audit_day60_features import ROOT, SOURCE, cohort_rows

TAG = "ap-rice-day60-baseline-v1"
OUT = ROOT / "protocol/ap_rice_day60_baseline_v1"
AUDIT = ROOT / "audits/2026-11-25/day60/ap_day60_fertilizer_audit.csv"


def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def canonical_hash(path):
    return digest(path.read_text(encoding="utf-8-sig"))  # Universal LF newlines.


def block_id(latitude, longitude, resolution):
    step = Decimal(resolution)
    if not (-90 <= Decimal(latitude) <= 90 and -180 <= Decimal(longitude) <= 180) or step <= 0:
        raise ValueError("Invalid coordinates or block resolution")
    y = int((Decimal(latitude) / step).to_integral_value(rounding=ROUND_FLOOR))
    x = int((Decimal(longitude) / step).to_integral_value(rounding=ROUND_FLOOR))
    return digest(f"{TAG}|{resolution}|{y}|{x}")[:16]


def metadata_rows():
    with AUDIT.open(encoding="utf-8", newline="") as handle:
        audit = {row["audit_row_key"]: row for row in csv.DictReader(handle)}
    rows = []
    exclusions = []
    for source in cohort_rows():
        key = digest(source["Merged_ID"])[:16]
        record = audit[key]
        if not record["n60_documented_mineral_kg_ha"] or record["audit_chronology_errors"]:
            exclusions.append({"row_key": key, "reason": "application_after_recorded_harvest"})
            continue
        transplanted = date.fromisoformat(source["TDATE"])
        if transplanted.year != int(source["year"]):
            raise ValueError("Transplant year differs from source year")
        rows.append({"row_key": key, "year": transplanted.year,
                     "cutoff_date": (transplanted + timedelta(days=60)).isoformat(),
                     "harvest_date": source["HDATE"],
                     "block_01": block_id(source["LAT"], source["LONG"], "0.1"),
                     "block_02": block_id(source["LAT"], source["LONG"], "0.2")})
    if len(rows) != 1461 or len(exclusions) != 2:
        raise ValueError("Cohort changed; do not reuse version 1")
    return sorted(rows, key=lambda r: r["row_key"]), exclusions


def fold_allocation(rows, group_column):
    sizes = Counter(row[group_column] for row in rows)
    loads, groups = [0] * 5, [0] * 5
    allocation = {}
    # Block IDs are hashes of coordinates and a fixed namespace. Sorting by size
    # balances observations; the hash is the outcome-independent tie-breaker.
    for block in sorted(sizes, key=lambda key: (-sizes[key], key)):
        fold = min(range(5), key=lambda i: (loads[i], groups[i], i))
        allocation[block] = fold
        loads[fold] += sizes[block]
        groups[fold] += 1
    return allocation


def assign_roles(rows):
    fine, coarse = fold_allocation(rows, "block_01"), fold_allocation(rows, "block_02")
    earlier_blocks = {row["block_01"] for row in rows if row["year"] < 2019}
    first_future_cutoff = min(row["cutoff_date"] for row in rows if row["year"] == 2019)
    output = []
    for row in rows:
        assigned = {key: row[key] for key in ["row_key", "year", "cutoff_date", "block_01", "block_02"]}
        assigned["spatial_fold_01"] = fine[row["block_01"]]
        assigned["spatial_fold_02"] = coarse[row["block_02"]]
        for resolution, allocation, column in [("01", fine, "block_01"), ("02", coarse, "block_02")]:
            for fold in range(5):
                assigned[f"spatial_{resolution}_{fold}"] = (
                    "test" if allocation[row[column]] == fold else
                    "calibration" if allocation[row[column]] == (fold + 1) % 5 else "fit")
        if row["year"] == 2019:
            assigned["chronological"] = "test"
            assigned["temporal_stratum"] = "earlier_covered_block" if row["block_01"] in earlier_blocks else "new_block"
        elif row["harvest_date"] >= first_future_cutoff:
            assigned["chronological"] = "excluded_label_not_available"
            assigned["temporal_stratum"] = "earlier_cohort"
        else:
            assigned["chronological"] = "calibration" if fine[row["block_01"]] == 0 else "fit"
            assigned["temporal_stratum"] = "earlier_cohort"
        output.append(assigned)
    return sorted(output, key=lambda row: row["row_key"])


def split_summary(rows, column, group_column):
    return {role: {"rows": sum(r[column] == role for r in rows),
                   "blocks": len({r[group_column] for r in rows if r[column] == role}),
                   "years": dict(sorted(Counter(r["year"] for r in rows if r[column] == role).items()))}
            for role in ["fit", "calibration", "test"]}


def validate(rows):
    if len({r["row_key"] for r in rows}) != len(rows):
        raise ValueError("Duplicate audit keys")
    for resolution in ["01", "02"]:
        for fold in range(5):
            column = f"spatial_{resolution}_{fold}"
            sets = [{r[f"block_{resolution}"] for r in rows if r[column] == role} for role in ["fit", "calibration", "test"]]
            if not all(sets) or any(sets[i] & sets[j] for i in range(3) for j in range(i+1, 3)):
                raise ValueError("Spatial group leakage or empty partition")
        for row in rows:
            if sum(row[f"spatial_{resolution}_{f}"] == "test" for f in range(5)) != 1:
                raise ValueError("Spatial test rows are not exhaustive and unique")
    if any(r["year"] == 2019 for r in rows if r["chronological"] in ("fit", "calibration")):
        raise ValueError("Future year leaked into fit/calibration")
    early_fit = {r["block_01"] for r in rows if r["chronological"] == "fit"}
    early_cal = {r["block_01"] for r in rows if r["chronological"] == "calibration"}
    new_test = {r["block_01"] for r in rows if r["chronological"] == "test" and r["temporal_stratum"] == "new_block"}
    if early_fit & early_cal or new_test & (early_fit | early_cal):
        raise ValueError("Temporal calibration or new-block leakage")


def build():
    metadata, exclusions = metadata_rows()
    rows = assign_roles(metadata)
    validate(rows)
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=rows[0].keys(), lineterminator="\n")
    writer.writeheader(); writer.writerows(rows)
    assignments = buffer.getvalue()
    spatial = {f"spatial_{res}_{fold}": split_summary(rows, f"spatial_{res}_{fold}", f"block_{res}")
               for res in ["01", "02"] for fold in range(5)}
    summary = {"rows": len(rows), "excluded_rows": exclusions,
               "years": dict(sorted(Counter(r["year"] for r in rows).items())),
               "spatial": spatial, "chronological": split_summary(rows, "chronological", "block_01"),
               "temporal_test_strata": {label: {"rows": sum(r["temporal_stratum"] == label for r in rows),
                   "blocks": len({r["block_01"] for r in rows if r["temporal_stratum"] == label})}
                   for label in ["earlier_covered_block", "new_block"]},
               "earliest_2019_cutoff": min(r["cutoff_date"] for r in rows if r["year"] == 2019),
               "latest_earlier_harvest": max(r["harvest_date"] for r in metadata if r["year"] < 2019)}
    fit_blocks = {r["block_01"] for r in rows if r["chronological"] == "fit"}
    cal_blocks = {r["block_01"] for r in rows if r["chronological"] == "calibration"}
    summary["temporal_test_block_exposure"] = dict(Counter(
        "in_fit" if r["block_01"] in fit_blocks else "calibration_only" if r["block_01"] in cal_blocks else "new_to_earlier_cohort"
        for r in rows if r["chronological"] == "test"))
    spec = {"protocol_id": TAG, "frozen_on": "2026-11-25", "stage": "retrospective_development",
            "previously_explored_source": True, "independent_final_test": False, "model_fit": False,
            "source_md5": hashlib.md5((SOURCE / "NUE_survey_dataset_v2.csv").read_bytes()).hexdigest(),
            "audit_csv_sha256_canonical_lf": canonical_hash(AUDIT),
            "reconstruction_code_sha256_canonical_lf": canonical_hash(ROOT / "audit_day60_features.py"),
            "freeze_code_sha256_canonical_lf": canonical_hash(Path(__file__)),
            "assignment_csv_sha256_canonical_lf": digest(assignments),
            "feature_contract": {
                "raw_concepts": ["documented_mineral_N_day60", "mapped_topsoil_pH", "transplant_date",
                                 "variety_category", "perceived_soil_texture", "perceived_drainage", "irrigation_availability_code"],
                "numeric": ["n60_documented_mineral_kg_ha", "SoilGrids_phh2o", "transplant_doy_sin", "transplant_doy_cos"],
                "categorical": ["VARTYPE", "SOILTEX", "DCLASS", "IRRIAVA"],
                "calendar_formula": "angle=2*pi*(day_of_year-1)/(366 if leap year else 365); emit sin(angle),cos(angle)",
                "missing_category": "__missing__", "numeric_imputation": "fit-only median",
                "encoding": "fit-only one-hot, unknown categories ignored; no global encoding fit",
                "target": "source yield_kg_ha / 100, q/ha; no target imputation",
                "excluded": ["P2O5_ha", "K2O_ha", "DAP-P partial contribution", "seasonal N", "post-cutoff N",
                             "all audit_* fields", "harvest date/durations", "annual precipitation", "PFPn",
                             "organic amount", "raw coordinates", "IDs", "year", "plot area as predictor", "demographics", "sale price"],
                "N_limitation": "Recorded source slots only; fourth urea unknown for all rows; no organic N included",
            },
            "fixed_recipes": {
                "median": {"strategy": "fit-partition target median; no inputs"},
                "ridge": {"alpha": 1.0, "solver": "svd", "numeric_scaling": "fit-only StandardScaler"},
                "random_forest": {"n_estimators": 300, "max_depth": 8, "min_samples_leaf": 10,
                                  "max_features": 1.0, "bootstrap": True, "random_state": 20261125, "n_jobs": 1},
            },
            "predeclared_ablation": "Repeat ridge and random_forest without documented N; same rows, splits and settings",
            "hyperparameter_search": False, "automatic_model_promotion": False,
            "preprocessing_fit_scope": "fit rows only; calibration and evaluation never fit imputers, encoders, scalers or estimators",
            "prediction_postprocessing": "no clipping predictions or interval endpoints; report invalid/negative outputs",
            "subgroup_reports": ["year", "variety_category", "irrigation_code", "missing_or_unknown_category", "temporal_block_exposure"],
            "spatial_rule": "Decimal floor(latitude/resolution), floor(longitude/resolution), origin 0; hash namespaced block; size-descending greedy row balancing; tie by block hash, then fold load/block count/index",
            "spatial_role_rule": "test fold f; calibration fold (f+1)%5; remaining three folds fit",
            "primary_spatial_resolution_degrees": "0.1", "predeclared_resolution_sensitivity_degrees": "0.2",
            "temporal_rule": "fit/calibration in 2017-2018, early fold0 calibration; test all 2019; labels must predate earliest 2019 cutoff",
            "temporal_joint_diagnostic": "Subset the same 2019 predictions to blocks absent in all earlier years; do not refit or call it independent replication",
            "interval": {"nominal_level": .9, "method": "absolute-residual split conformal",
                         "rank": "ceil((n_cal+1)*0.9), 1-based; unavailable if rank>n_cal",
                         "guarantee": "none asserted under spatial clustering or temporal shift"},
            "metrics": {"primary": "MAE q/ha", "secondary": ["RMSE", "R2", "mean(pred-actual)", "coverage90", "mean interval width"],
                        "spatial_aggregation": "pooled once-per-row test predictions; also equal-block MAE; report each fold",
                        "uncertainty": "1000 paired block-bootstrap replicates, seed20261125, descriptive 95% percentile intervals; not external-validity evidence"},
            "summary": summary}
    return spec, assignments


def immutable_write(path, content):
    if path.exists() and path.read_text(encoding="utf-8") != content:
        raise FileExistsError(f"Frozen artifact differs: {path}. Declare a new version rather than overwriting.")
    if not path.exists():
        path.write_text(content, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--freeze", action="store_true")
    args = parser.parse_args()
    spec, assignments = build()
    if args.freeze:
        OUT.mkdir(parents=True, exist_ok=True)
        immutable_write(OUT / "protocol.json", json.dumps(spec, indent=2, allow_nan=False) + "\n")
        immutable_write(OUT / "assignments.csv", assignments)
    print(json.dumps({"frozen": args.freeze, "rows": spec["summary"]["rows"],
                      "spatial_01_fold0": spec["summary"]["spatial"]["spatial_01_0"],
                      "chronological": spec["summary"]["chronological"],
                      "temporal_test_strata": spec["summary"]["temporal_test_strata"]}, indent=2))


if __name__ == "__main__":
    main()
