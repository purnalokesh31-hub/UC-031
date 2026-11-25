"""Summarize rice data readiness without fitting models or reading lockbox labels.

Only the already-explored CIMMYT survey outcomes are profiled. The historical
pilot is inspected through its manifest/protocol and CSV header, never its rows.
No individual coordinates or survey IDs are written to the report.
"""
import csv
import hashlib
import json
import math
import statistics
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "data/external/cimmyt_rice_2026"
OUTPUT = ROOT / "audits/2026-11-25/rice_data_readiness.json"
MISSING = {"", "NA", "NaN", "nan", "NULL", None}


def number(value):
    try:
        return float(value)
    except (ValueError, TypeError):
        return math.nan


def counts(rows, key):
    return dict(sorted(Counter(row[key] for row in rows).items()))


def main():
    csv_path = SOURCE / "NUE_survey_dataset_v2.csv"
    with csv_path.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        columns = reader.fieldnames
        raw = list(reader)
    rows = raw
    stages = []

    def retain(label, predicate):
        nonlocal rows
        before = len(rows)
        rows = [row for row in rows if predicate(row)]
        stages.append({"stage": label, "removed": before - len(rows), "remaining": len(rows)})

    # Reproduce the existing exploratory benchmark's exposed filters exactly.
    retain("monsoon_kharif", lambda r: r["SEASON"] == "Kharif")
    retain("transplanted", lambda r: r["EST_binary"] == "Transplanted")
    retain("yield_0_5_to_10_t_ha", lambda r: 500 <= number(r["yield_kg_ha"]) <= 10000)
    retain("nitrogen_0_to_400_kg_ha", lambda r: 0.000001 <= number(r["N_kg_ha"]) <= 400)
    for name, low, high, label in [
        ("Nursery_duration", 0, 100, "nursery_duration_0_to_100_days"),
        ("Field_duration", 60, 300, "field_duration_60_to_300_days"),
        ("Crop_duration", 90, 340, "crop_duration_90_to_340_days"),
    ]:
        retain(label, lambda r, name=name, low=low, high=high:
               r[name] in MISSING or low <= number(r[name]) <= high)
    for name in ["P2O5_ha", "K2O_ha"]:
        retain(f"{name}_finite_0_to_500", lambda r, name=name: 0 <= number(r[name]) <= 500)
    retain("soil_ph_3_to_10", lambda r: 3 <= number(r["SoilGrids_phh2o"]) <= 10)
    ap = [row for row in rows if row["Region"] == "AP"]
    candidates = ["N_kg_ha", "P2O5_ha", "K2O_ha", "SoilGrids_phh2o", "IRRIAVA", "IRRINU",
                  "VARTYPE", "SOILTEX", "DCLASS", "SDATE", "TDATE", "HDATE", "year", "total_precip"]
    summaries = {}
    for name in ["yield_kg_ha", "N_kg_ha", "P2O5_ha", "K2O_ha", "SoilGrids_phh2o"]:
        values = sorted(number(row[name]) for row in ap)
        quartiles = statistics.quantiles(values, n=4, method="inclusive")
        summaries[name] = dict(zip(["min", "q25", "median", "q75", "max"],
                                   [values[0], *quartiles, values[-1]]))
    urea_pairs = [(prefix + "UREA", prefix + "UREADY") for prefix in ["FTD", "STD", "TTD", "FourthTD"]]
    urea_timing = {"positive_urea_after_day_60_rows": 0, "positive_urea_missing_timing_rows": 0}
    for row in ap:
        if any(number(row[amount]) > 0 and number(row[day]) > 60 for amount, day in urea_pairs):
            urea_timing["positive_urea_after_day_60_rows"] += 1
        if any(number(row[amount]) > 0 and not math.isfinite(number(row[day])) for amount, day in urea_pairs):
            urea_timing["positive_urea_missing_timing_rows"] += 1
    crop_dates = [(date.fromisoformat(row["TDATE"]), date.fromisoformat(row["HDATE"])) for row in ap]
    # Published coordinates are truncated; counts describe cells, not unique farms.
    cells = Counter((row["LAT"], row["LONG"]) for row in ap)
    pilot_folder = ROOT / "data/processed/rice_pilot_1981_2012"
    pilot_manifest = json.loads((pilot_folder / "manifest.json").read_text())
    lockbox = json.loads((ROOT / "protocol/rice_pilot_lockbox.json").read_text())
    with (pilot_folder / "panel.csv").open(encoding="utf-8-sig") as handle:
        pilot_columns = next(csv.reader(handle))  # Do not read any outcome rows.
    with (ROOT.parent / "backend/data/crop_data.csv").open(newline="") as handle:
        synthetic_counts = counts(list(csv.DictReader(handle)), "crop_type")
    prior = json.loads((ROOT / "results/cimmyt_rice_input_only_20261006/benchmark_report.json").read_text())
    if stages != [{"stage": key, **value} for key, value in prior["filter_counts"]["stages"].items()]:
        raise ValueError("Current filters no longer reproduce the recorded benchmark; review before interpreting.")
    md5 = hashlib.md5(csv_path.read_bytes()).hexdigest()
    if md5 != prior["source"]["md5"]:
        raise ValueError("Survey changed from the previously audited source.")
    with (ROOT / "results/cimmyt_rice_input_only_20261006/region_holdout_metrics.csv").open(newline="") as handle:
        ap_holdout = next(r for r in csv.DictReader(handle) if r["variant"] == "four_input_fields"
                          and r["model"] == "fixed_mean_ensemble_by_region" and r["held_out_region"] == "AP")
    report = {
        "audit_date": "2026-11-25", "operation": "source profiling and existing-result review only; no model fit",
        "survey": {
            "path": str(csv_path.relative_to(ROOT.parent)), "md5": md5,
            "codebook_md5": hashlib.md5((SOURCE / "Variable_Details_v2.xlsx").read_bytes()).hexdigest(),
            "raw_rows": len(raw), "columns": len(columns), "raw_regions": counts(raw, "Region"),
            "raw_ap_years": counts([r for r in raw if r["Region"] == "AP"], "year"),
            "filter_stages": stages, "eligible_rows": len(rows), "eligible_regions": counts(rows, "Region"),
            "missing_eligible": {name: sum(r[name] in MISSING for r in rows) for name in candidates},
            "available_columns": columns,
        },
        "ap_eligible": {
            "rows": len(ap), "years": counts(ap, "year"), "survey_collections": counts(ap, "Dataset"),
            "irrigation_availability_codes": counts(ap, "IRRIAVA"), "variety_types": counts(ap, "VARTYPE"),
            "missing": {name: sum(r[name] in MISSING for r in ap) for name in candidates},
            "duplicate_observation_ids": len(ap) - len({r["Merged_ID"] for r in ap}),
            "published_coordinate_cells": len(cells), "cells_with_multiple_rows": sum(n > 1 for n in cells.values()),
            "summaries": summaries, "urea_timing": urea_timing,
            "harvest_on_or_before_day_60_rows": sum(end <= start + timedelta(days=60) for start, end in crop_dates),
            "transplant_year_disagrees_with_year_column": sum(str(date.fromisoformat(r["TDATE"]).year) != r["year"] for r in ap),
            "plant_to_harvest_days": {"min": min((end-start).days for start, end in crop_dates),
                                      "max": max((end-start).days for start, end in crop_dates)},
            "existing_cross_region_holdout": {k: ap_holdout[k] for k in ["n", "mae_q_ha", "rmse_q_ha", "r2", "p90_abs_error_q_ha"]},
        },
        "historical_pilot": {
            "rows_from_manifest": pilot_manifest["rows"], "districts_from_manifest": pilot_manifest["districts"],
            "columns_from_header_only": pilot_columns,
            "roles_from_frozen_protocol": lockbox["crops"]["Rice"]["roles"],
            "reserved_outcome_rows_read": False, "reserved_outcomes_scored": False,
        },
        "synthetic_crop_counts": synthetic_counts,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(json.dumps({"report": str(OUTPUT), "eligible_survey_rows": len(rows), "eligible_ap_rows": len(ap),
                      "ap_years": report["ap_eligible"]["years"], "urea_timing": urea_timing,
                      "harvest_on_or_before_day_60_rows": report["ap_eligible"]["harvest_on_or_before_day_60_rows"],
                      "reserved_outcome_rows_read": False}, indent=2))


if __name__ == "__main__":
    main()
