"""Reconstruct source-accounted fertilizer inputs, preserving unknown quantities.

No model fit, no weather retrieval, no historical district lockbox reads.
The output CSV is an audit table: audit_* columns are forbidden predictors.
"""
import csv
import hashlib
import json
import math
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

from audit_rice_readiness import ROOT, SOURCE, MISSING, number

OUT = ROOT / "audits/2026-11-25/day60"
TOLERANCE = 1e-6  # kg N per plot, declared arithmetic tolerance, not fitted.
COMPONENTS = {"urea": "UREA_N", "dap": "DAP_N", "npk": "NPK_N", "npks": "NPKS_N", "other": "OFERT_N"}


def cohort_rows():
    path = SOURCE / "NUE_survey_dataset_v2.csv"
    identity = json.loads((ROOT / "audits/2026-11-25/rice_data_readiness.json").read_text())
    if hashlib.md5(path.read_bytes()).hexdigest() != identity["survey"]["md5"]:
        raise ValueError("Source differs from audited version")
    with path.open(encoding="utf-8-sig", newline="") as handle:
        raw = list(csv.DictReader(handle))
    rows = [r for r in raw if r["Region"] == "AP" and r["SEASON"] == "Kharif" and r["EST_binary"] == "Transplanted"
            and 500 <= number(r["yield_kg_ha"]) <= 10000 and .000001 <= number(r["N_kg_ha"]) <= 400
            and all(r[c] in MISSING or lo <= number(r[c]) <= hi for c, lo, hi in
                    [("Nursery_duration", 0, 100), ("Field_duration", 60, 300), ("Crop_duration", 90, 340)])
            and all(0 <= number(r[c]) <= 500 for c in ["P2O5_ha", "K2O_ha"])
            and 3 <= number(r["SoilGrids_phh2o"]) <= 10]
    if len(rows) != identity["ap_eligible"]["rows"]:
        raise ValueError("Cohort no longer reconciles with the earlier audit")
    return rows


def contribution(amount, fraction, day, cutoff=60):
    """Unknown amount/grade/timing must not silently become zero."""
    if not math.isfinite(amount) or amount < 0:
        raise ValueError("Unknown or invalid dose")
    if amount == 0:
        return 0.0
    if not math.isfinite(fraction) or not 0 <= fraction <= 1:
        raise ValueError("Unknown nutrient fraction")
    if fraction == 0:
        return 0.0
    if not math.isfinite(day):
        raise ValueError("Positive nutrient dose has unknown timing")
    return amount * fraction if day <= cutoff else 0.0


def events(row):
    output = []
    for family, code, fraction in [("urea", "UREA", .46), ("dap", "DAP", .18),
                                    ("npk", "NPK", number(row["N_in_NPK"])),
                                    ("npks", "NPKS", number(row["N_in_NPKS"]))]:
        for prefix in ["B", "FTD", "STD", "TTD"]:
            amount_column = prefix + code
            output.append({"family": family, "amount_column": amount_column,
                           "amount": number(row[amount_column]), "fraction": fraction,
                           "day": 0.0 if prefix == "B" else number(row[prefix + code + "DY"])})
    for prefix in ["B", "FTD", "STD", "TTD"]:
        output.append({"family": "other", "amount_column": prefix + "OFERTAT",
                       "amount": number(row[prefix + "OFERTAT"]),
                       "fraction": number(row["N_in_" + prefix + "OFERT"]),
                       "day": 0.0 if prefix == "B" else number(row[prefix + "OFERTDY"])})
    # The extra fourth-urea slot is optional in the harmonized file. Missing
    # values are flagged separately, not converted to a known absent application.
    if row["FourthTDUREA"] not in MISSING:
        output.append({"family": "urea", "amount_column": "FourthTDUREA", "amount": number(row["FourthTDUREA"]),
                       "fraction": .46, "day": number(row["FourthTDUREADY"])})
    return output


def summarize(values):
    values = sorted(values)
    return {"min": values[0], "median": (values[(len(values)-1)//2] + values[len(values)//2])/2, "max": values[-1]}


def main():
    rows = cohort_rows()
    audit = []
    event_stats = {}
    residuals = {family: [] for family in COMPONENTS}
    residuals.update(total=[], rate=[])
    reasons = Counter()
    for row in rows:
        recorded = events(row)
        area = number(row["CRLPARHA"])
        if not math.isfinite(area) or area <= 0:
            raise ValueError("Invalid plot area")
        tdate = date.fromisoformat(row["TDATE"])
        harvest = date.fromisoformat(row["HDATE"])
        harvest_day = (harvest - tdate).days
        components = {family: 0.0 for family in COMPONENTS}
        through60 = 0.0
        late = 0.0
        chronological_errors = []
        for event in recorded:
            col = event["amount_column"]
            stats = event_stats.setdefault(col, {"positive_rows": 0, "positive_missing_day_rows": 0,
                                                "after_day60_rows": 0, "after_harvest_rows": 0})
            full = contribution(event["amount"], event["fraction"], 0)
            components[event["family"]] += full
            through60 += contribution(event["amount"], event["fraction"], event["day"])
            if event["amount"] > 0:
                stats["positive_rows"] += 1
                stats["positive_missing_day_rows"] += int(not math.isfinite(event["day"]))
                stats["after_day60_rows"] += int(event["day"] > 60)
                stats["after_harvest_rows"] += int(event["day"] > harvest_day)
                if event["day"] > harvest_day:
                    chronological_errors.append(col)
            if event["day"] > 60:
                late += full
        for family, target in COMPONENTS.items():
            residuals[family].append(abs(components[family] - number(row[target])))
        total = sum(components.values())
        residuals["total"].append(abs(total - number(row["Total_N"])))
        residuals["rate"].append(abs(total / area - number(row["N_kg_ha"])))
        all_match = all(residuals[key][-1] <= TOLERANCE for key in residuals)
        if not all_match:
            raise ValueError("Nitrogen reconstruction does not reconcile; do not publish inputs")
        if abs(through60 + late - total) > TOLERANCE:
            raise ValueError("Cutoff partition does not reconcile")
        fourth_missing = row["FourthTDUREA"] in MISSING
        if fourth_missing:
            reasons["fourth_urea_slot_missing"] += 1
        if chronological_errors:
            reasons["application_after_recorded_harvest"] += 1
        compound_used = any(event["family"] in ("npk", "npks") and event["amount"] > 0 for event in recorded)
        p_reasons = []
        if number(row["TOTSSP"]) > 0 or number(row["TOTTSP"]) > 0:
            p_reasons.append("SSP_TSP_timing_missing")
        if compound_used:
            p_reasons.append("compound_P_grade_not_explicit")
        k_reasons = []
        if number(row["TOTMOP"]) > 0:
            k_reasons.append("MOP_timing_missing")
        if compound_used:
            k_reasons.append("compound_K_grade_not_explicit")
        dap_p60 = sum(contribution(e["amount"], .46, e["day"]) for e in recorded if e["family"] == "dap") / area
        # P/K source definitions exclude unspecified 'other fertiliser'. These
        # exact-source values must not be described as all physical P/K applied.
        p60 = dap_p60 if not p_reasons and not chronological_errors else None
        k60 = 0.0 if not k_reasons and not chronological_errors else None
        if not p_reasons:
            dap_p_season = sum(contribution(e["amount"], .46, 0) for e in recorded if e["family"] == "dap") / area
            if abs(dap_p_season - number(row["P2O5_ha"])) > TOLERANCE:
                raise ValueError("Identified P does not reconcile with source seasonal P")
        if not k_reasons and abs(number(row["K2O_ha"])) > TOLERANCE:
            raise ValueError("Identified zero K does not reconcile with source seasonal K")
        audit.append({
            "audit_row_key": hashlib.sha256(row["Merged_ID"].encode()).hexdigest()[:16],
            "transplant_date": tdate.isoformat(), "cutoff_date": (tdate + timedelta(days=60)).isoformat(),
            "n60_documented_mineral_kg_ha": through60 / area if not chronological_errors else None,
            "dap_p2o5_contribution_day60_kg_ha": dap_p60 if not chronological_errors else None,
            "p2o5_source_accounted_day60_kg_ha": p60,
            "k2o_source_accounted_day60_kg_ha": k60,
            "audit_reconstructed_season_N_kg_plot": total,
            "audit_supplied_season_N_kg_plot": number(row["Total_N"]),
            "audit_N_applied_after_day60_kg_ha": late / area,
            "audit_chronology_errors": ";".join(chronological_errors),
            "audit_fourth_urea_missing": fourth_missing,
            "audit_P_unresolved": ";".join(p_reasons), "audit_K_unresolved": ";".join(k_reasons),
            "audit_prospective_capture_timestamp_available": False,
            "audit_full_day60_contract_ready": False,
        })
    # Diagnostics of harmonized seasonal columns, not coefficients permitted
    # for reconstructing an operational cutoff feature.
    ssp_implied = []
    mop_implied = []
    for row in rows:
        recorded = events(row)
        compounds = sum(e["amount"] for e in recorded if e["family"] in ("npk", "npks"))
        dap = sum(e["amount"] for e in recorded if e["family"] == "dap")
        if compounds == 0 and number(row["TOTSSP"]) > 0 and number(row["TOTTSP"]) == 0:
            ssp_implied.append(round((number(row["P2O5_ha"]) * number(row["CRLPARHA"]) - .46 * dap) / number(row["TOTSSP"]), 6))
        if compounds == 0 and number(row["TOTMOP"]) > 0:
            mop_implied.append(round(number(row["K2O_ha"]) * number(row["CRLPARHA"]) / number(row["TOTMOP"]), 6))
    report = {
        "audit_date": "2026-11-25", "cutoff": "day <= 60 inclusive; planting applications at day 0",
        "rows": len(rows), "source_md5": hashlib.md5((SOURCE / "NUE_survey_dataset_v2.csv").read_bytes()).hexdigest(),
        "arithmetic_tolerance": {"value": TOLERANCE, "plot_component_unit": "kg N", "rate_unit": "kg N/ha"},
        "N_coefficients": {"urea": .46, "DAP": .18, "NPK_NPKS_other": "source N_in_* fractions; not inferred P/K grades"},
        "full_season_reconciliation": {key: {"max_absolute_error": max(vals), "rows_within_tolerance": sum(v <= TOLERANCE for v in vals)} for key, vals in residuals.items()},
        "documented_N60_available_rows": sum(r["n60_documented_mineral_kg_ha"] is not None for r in audit),
        "documented_N60_summary_kg_ha": summarize([r["n60_documented_mineral_kg_ha"] for r in audit if r["n60_documented_mineral_kg_ha"] is not None]),
        "recorded_late_N_rows": sum(r["audit_N_applied_after_day60_kg_ha"] > TOLERANCE for r in audit),
        "P60_source_accounted_available_rows": sum(r["p2o5_source_accounted_day60_kg_ha"] is not None for r in audit),
        "K60_source_accounted_available_rows": sum(r["k2o_source_accounted_day60_kg_ha"] is not None for r in audit),
        "joint_documented_N_and_source_accounted_PK_rows": sum(all(r[k] is not None for k in ["n60_documented_mineral_kg_ha", "p2o5_source_accounted_day60_kg_ha", "k2o_source_accounted_day60_kg_ha"]) for r in audit),
        "organic_product_records": {"positive_amount_rows": sum(number(r["Organic_fert_kg_plot"]) > 0 for r in rows),
                                    "missing_amount_rows": sum(r["Organic_fert_kg_plot"] in MISSING for r in rows),
                                    "organic_N_reconstructed": False},
        "seasonal_grade_diagnostics_only": {"SSP_implied_P2O5_fraction_counts": dict(Counter(ssp_implied)),
                                            "MOP_implied_K2O_fraction_counts": dict(Counter(mop_implied)),
                                            "used_for_day60_feature_construction": False},
        "P_unknown_reasons": dict(Counter(reason for r in audit for reason in r["audit_P_unresolved"].split(";") if reason)),
        "K_unknown_reasons": dict(Counter(reason for r in audit for reason in r["audit_K_unresolved"].split(";") if reason)),
        "flags": dict(reasons), "events": event_stats,
        "limitations": ["Fourth urea amount is missing, not an observed zero: N60 covers documented source-accounted slots only.",
            "Agreement with derived source totals is internal arithmetic consistency, not independent measurement validation.",
            "No per-event capture timestamps establish prospective availability.",
            "No daily weather feature set or verified harvest grain/moisture basis has been prepared.",
            "Audit columns, seasonal totals and post-cutoff quantities must never be model predictors."],
        "model_fit": False, "reserved_district_data_read": False,
    }
    OUT.mkdir(parents=True, exist_ok=True)
    with (OUT / "ap_day60_fertilizer_audit.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=audit[0].keys())
        writer.writeheader(); writer.writerows(audit)
    availability = []
    def available(name, count, status, gap):
        availability.append({"feature": name, "rows_with_candidate_value": count,
                             "total_cohort_rows": len(rows), "status": status, "remaining_gap": gap})
    available("transplant_date_and_cutoff", len(rows), "retrospective_dates_complete", "Need actual capture timestamps for prospective use")
    available("documented_mineral_N_day60", report["documented_N60_available_rows"], "conditional_source_reconstruction", "Fourth urea unknown in all rows; resolve two chronology errors; excludes unrecorded/organic N")
    available("DAP_P2O5_contribution_day60", report["documented_N60_available_rows"], "identified_contribution_only", "Not total P2O5 when other P products were used")
    available("source_accounted_P2O5_day60", report["P60_source_accounted_available_rows"], "partial_cohort", "SSP/TSP dates and compound P grades; unspecified-other product P excluded by source definition")
    available("source_accounted_K2O_day60", report["K60_source_accounted_available_rows"], "partial_cohort_all_identified_values_zero", "MOP dates and compound K grades; unspecified-other product K excluded by source definition")
    for feature, column in [("mapped_topsoil_pH", "SoilGrids_phh2o"), ("variety_category", "VARTYPE"),
                            ("irrigation_availability", "IRRIAVA"), ("perceived_soil_texture", "SOILTEX"), ("perceived_drainage", "DCLASS")]:
        available(feature, sum(r[column] not in MISSING for r in rows), "retrospective_context", "Confirm units/coding and availability at cutoff; mapped soil is not a plot lab measurement")
    available("published_approximate_location", len(rows), "coarse_context_only", "Rounded cells are not precise plots or confirmed farm IDs")
    for feature, gap in [
        ("date_bounded_weather", "Need available daily data through cutoff; annual totals are future information"),
        ("measured_field_soil_moisture", "No matching field measurement in source"),
        ("event_capture_timestamps", "Reported application day does not prove the record existed at forecast time"),
        ("verified_farm_identity", "Merged_ID identifies observations, not demonstrated independent farms"),
        ("verified_harvest_measurement_and_grain_basis", "Need measurement method, grain basis, moisture and new independent measured harvests"),
    ]:
        available(feature, 0, "missing_or_unverified", gap)
    with (OUT / "feature_availability.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=availability[0].keys())
        writer.writeheader(); writer.writerows(availability)
    (OUT / "summary.json").write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(json.dumps({key: report[key] for key in ["rows", "documented_N60_available_rows", "recorded_late_N_rows",
        "P60_source_accounted_available_rows", "K60_source_accounted_available_rows", "flags", "P_unknown_reasons", "K_unknown_reasons"]}, indent=2))


if __name__ == "__main__":
    main()
