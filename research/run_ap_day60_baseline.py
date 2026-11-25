"""Execute frozen development comparisons; never promote or export app models."""
import argparse
import calendar
import csv
import hashlib
import io
import json
import math
import platform
from datetime import date, datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from audit_day60_features import MISSING, cohort_rows
from freeze_ap_day60_baseline import AUDIT, OUT, ROOT, build, canonical_hash, digest, validate

METHODS = ("median", "ridge", "random_forest", "ridge_without_n", "random_forest_without_n")
DEFAULT_OUTPUT = ROOT / "results/ap_rice_day60_baseline_v1"


def verify_freeze():
    spec = json.loads((OUT / "protocol.json").read_text(encoding="utf-8"))
    rebuilt_spec, assignments = build()
    # JSON object keys (including integer crop years) are strings on disk.
    if spec != json.loads(json.dumps(rebuilt_spec)) or canonical_hash(OUT / "assignments.csv") != digest(assignments):
        raise ValueError("Frozen protocol/input identity mismatch; stop before fitting")
    rows = list(csv.DictReader(io.StringIO(assignments)))
    # Frozen metadata validator uses numeric crop years.
    validate([{**r, "year": int(r["year"])} for r in rows])
    return spec, pd.DataFrame(rows).set_index("row_key", verify_integrity=True)


def load_matrix(spec, roles):
    source = {digest(r["Merged_ID"])[:16]: r for r in cohort_rows()}
    with AUDIT.open(encoding="utf-8", newline="") as handle:
        audit = {r["audit_row_key"]: r for r in csv.DictReader(handle)}
    records, targets = [], []
    for key in roles.index:
        row = source[key]
        transplanted = date.fromisoformat(row["TDATE"])
        angle = 2 * math.pi * (transplanted.timetuple().tm_yday - 1) / (366 if calendar.isleap(transplanted.year) else 365)
        values = {"n60_documented_mineral_kg_ha": float(audit[key]["n60_documented_mineral_kg_ha"]),
                  "SoilGrids_phh2o": float(row["SoilGrids_phh2o"]),
                  "transplant_doy_sin": math.sin(angle), "transplant_doy_cos": math.cos(angle)}
        values.update({c: "__missing__" if row[c] in MISSING else row[c]
                       for c in spec["feature_contract"]["categorical"]})
        records.append(values)
        targets.append(float(row["yield_kg_ha"]) / 100)
    columns = spec["feature_contract"]["numeric"] + spec["feature_contract"]["categorical"]
    frame = pd.DataFrame(records, index=roles.index)[columns]
    target = pd.Series(targets, index=roles.index, name="actual_q_ha")
    if len(frame) != 1461 or not np.isfinite(target).all():
        raise ValueError("Invalid cohort/target")
    return frame, target


def make_estimator(method, spec):
    numeric = list(spec["feature_contract"]["numeric"])
    categorical = list(spec["feature_contract"]["categorical"])
    if method.endswith("_without_n"):
        numeric.remove("n60_documented_mineral_kg_ha")
    is_ridge = method.startswith("ridge")
    steps = [("impute", SimpleImputer(strategy="median"))]
    if is_ridge:
        steps.append(("scale", StandardScaler()))
    preprocessing = ColumnTransformer([
        ("numeric", Pipeline(steps), numeric),
        ("categorical", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical),
    ], remainder="drop", sparse_threshold=0)
    if is_ridge:
        recipe = spec["fixed_recipes"]["ridge"]
        model = Ridge(alpha=recipe["alpha"], solver=recipe["solver"])
    else:
        model = RandomForestRegressor(**spec["fixed_recipes"]["random_forest"])
    return Pipeline([("preprocess", preprocessing), ("model", model)])


def conformal_radius(actual, predicted, level=.9):
    residuals = np.abs(np.asarray(actual) - np.asarray(predicted))
    rank = math.ceil((len(residuals) + 1) * level)
    if not len(residuals) or rank > len(residuals):
        return None
    return float(np.sort(residuals)[rank - 1])


def metrics(frame):
    actual = frame.actual_q_ha.to_numpy(dtype=float)
    predicted = frame.predicted_q_ha.to_numpy(dtype=float)
    error = predicted - actual
    sst = np.sum((actual - actual.mean()) ** 2)
    block_mae = pd.Series(np.abs(error), index=frame.index).groupby(frame.block).mean()
    return {"rows": len(frame), "blocks": int(frame.block.nunique()),
            "mae": float(np.abs(error).mean()), "rmse": float(np.sqrt(np.mean(error ** 2))),
            "r2": float(1 - np.sum(error ** 2) / sst) if len(frame) > 1 and sst > 0 else None,
            "bias": float(error.mean()), "equal_block_mae": float(block_mae.mean()),
            "coverage90": float(((actual >= frame.lower_q_ha) & (actual <= frame.upper_q_ha)).mean()),
            "mean_interval_width": float((frame.upper_q_ha - frame.lower_q_ha).mean()),
            "negative_predictions": int((predicted < 0).sum()),
            "negative_lower_bounds": int((frame.lower_q_ha < 0).sum())}


def paired_block_bootstrap(candidate, reference, replicates=1000, seed=20261125):
    keys = ["row_key", "split"]
    paired = candidate.merge(reference[keys + ["actual_q_ha", "predicted_q_ha"]], on=keys,
                             suffixes=("", "_reference"), validate="one_to_one")
    if len(paired) != len(candidate) or len(paired) != len(reference):
        raise ValueError("Unpaired evaluation rows")
    if not np.array_equal(paired.actual_q_ha, paired.actual_q_ha_reference):
        raise ValueError("Paired targets differ")
    paired["difference"] = (paired.predicted_q_ha - paired.actual_q_ha).abs() - (
        paired.predicted_q_ha_reference - paired.actual_q_ha).abs()
    aggregate = paired.groupby("block", sort=True).difference.agg(["sum", "count"])
    rng = np.random.default_rng(seed)
    samples = rng.integers(0, len(aggregate), size=(replicates, len(aggregate)))
    values = aggregate["sum"].to_numpy()[samples].sum(axis=1) / aggregate["count"].to_numpy()[samples].sum(axis=1)
    return {"mae_difference_vs_median": float(paired.difference.mean()),
            "ci95_low": float(np.quantile(values, .025)), "ci95_high": float(np.quantile(values, .975)),
            "bootstrap_blocks": len(aggregate), "replicates": replicates, "seed": seed}


def category_diagnostics(x_fit, x_other, categories):
    result = {}
    unknown_any = np.zeros(len(x_other), dtype=bool)
    for col in categories:
        unknown = ~x_other[col].isin(set(x_fit[col]))
        result[col] = {"missing": int((x_other[col] == "__missing__").sum()),
                       "unknown": int(unknown.sum()),
                       "unknown_values": sorted(x_other.loc[unknown, col].unique().tolist())}
        unknown_any |= unknown.to_numpy()
    return result, unknown_any


def execute(spec, roles, x, y):
    predictions, diagnostics = [], []
    splits = [(f"spatial_{res}", f"spatial_{res}_{fold}", f"block_{res}")
              for res in ["01", "02"] for fold in range(5)] + [("chronological", "chronological", "block_01")]
    cats = spec["feature_contract"]["categorical"]
    fit_blocks = set(roles.loc[roles.chronological == "fit", "block_01"])
    cal_blocks = set(roles.loc[roles.chronological == "calibration", "block_01"])
    for evaluation, split, block_column in splits:
        fit_keys = roles.index[roles[split] == "fit"]
        cal_keys = roles.index[roles[split] == "calibration"]
        test_keys = roles.index[roles[split] == "test"]
        category_test, unknown_test = category_diagnostics(x.loc[fit_keys], x.loc[test_keys], cats)
        category_cal, _ = category_diagnostics(x.loc[fit_keys], x.loc[cal_keys], cats)
        for method in METHODS:
            if method == "median":
                constant = float(y.loc[fit_keys].median())
                pcal, ptest = np.full(len(cal_keys), constant), np.full(len(test_keys), constant)
            else:
                estimator = make_estimator(method, spec)
                estimator.fit(x.loc[fit_keys], y.loc[fit_keys])
                pcal = estimator.predict(x.loc[cal_keys])
                ptest = estimator.predict(x.loc[test_keys])
            radius = conformal_radius(y.loc[cal_keys], pcal)
            if radius is None or not np.isfinite(ptest).all():
                raise ValueError("Unavailable interval or nonfinite prediction")
            output = pd.DataFrame({"row_key": test_keys, "evaluation": evaluation, "split": split,
                                   "method": method, "block": roles.loc[test_keys, block_column].to_numpy(),
                                   "year": roles.loc[test_keys, "year"].to_numpy(),
                                   "actual_q_ha": y.loc[test_keys].to_numpy(), "predicted_q_ha": ptest,
                                   "lower_q_ha": ptest - radius, "upper_q_ha": ptest + radius,
                                   "variety": x.loc[test_keys, "VARTYPE"].to_numpy(),
                                   "irrigation": x.loc[test_keys, "IRRIAVA"].to_numpy(),
                                   "missing_category": (x.loc[test_keys, cats] == "__missing__").any(axis=1).to_numpy(),
                                   "unknown_category": unknown_test,
                                   "temporal_stratum": roles.loc[test_keys, "temporal_stratum"].to_numpy(),
                                   "temporal_exposure": ["in_fit" if b in fit_blocks else "calibration_only" if b in cal_blocks
                                                         else "new_to_earlier_cohort" for b in roles.loc[test_keys, "block_01"]]})
            predictions.append(output)
            diagnostics.append({"evaluation": evaluation, "split": split, "method": method,
                                "fit_rows": len(fit_keys), "calibration_rows": len(cal_keys), "test_rows": len(test_keys),
                                "calibration_rank": math.ceil((len(cal_keys) + 1) * .9), "radius_q_ha": radius,
                                "test_categories": category_test, "calibration_categories": category_cal})
        print(f"Completed {split}: {len(fit_keys)} fit / {len(cal_keys)} calibration / {len(test_keys)} test", flush=True)
    return pd.concat(predictions, ignore_index=True), diagnostics


def summarize(predictions):
    summary, folds, subgroups, comparisons = [], [], [], []
    for (evaluation, method), frame in predictions.groupby(["evaluation", "method"], sort=True):
        if frame.row_key.duplicated().any():
            raise ValueError("A row was evaluated more than once")
        expected = 216 if evaluation == "chronological" else 1461
        if len(frame) != expected:
            raise ValueError("Incomplete evaluation coverage")
        summary.append({"evaluation": evaluation, "method": method, **metrics(frame)})
        for split, subset in frame.groupby("split", sort=True):
            folds.append({"evaluation": evaluation, "method": method, "split": split, **metrics(subset)})
        columns = ["year", "variety", "irrigation", "missing_category", "unknown_category"]
        if evaluation == "chronological":
            columns += ["temporal_stratum", "temporal_exposure"]
        for col in columns:
            for value, subset in frame.groupby(col, sort=True):
                subgroups.append({"evaluation": evaluation, "method": method, "subgroup": col,
                                  "value": str(value), **metrics(subset)})
        if method != "median":
            reference = predictions[(predictions.evaluation == evaluation) & (predictions.method == "median")]
            comparisons.append({"evaluation": evaluation, "method": method,
                                **paired_block_bootstrap(frame, reference)})
    return summary, folds, subgroups, comparisons


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, allow_nan=False) + "\n", encoding="utf-8", newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    if args.output.resolve() == OUT.resolve() or args.output.resolve().is_relative_to(OUT.resolve()):
        raise ValueError("Cannot write results into frozen protocol")
    if args.output.exists() and any(args.output.iterdir()):
        raise FileExistsError("Output exists; choose a new run directory")
    spec, roles = verify_freeze()
    x, y = load_matrix(spec, roles)
    predictions, diagnostics = execute(spec, roles, x, y)
    summary, folds, subgroups, comparisons = summarize(predictions)
    args.output.mkdir(parents=True, exist_ok=True)
    predictions.to_csv(args.output / "predictions.csv", index=False, lineterminator="\n")
    for name, rows in [("metrics", summary), ("fold_metrics", folds), ("subgroups", subgroups), ("comparisons", comparisons)]:
        pd.DataFrame(rows).to_csv(args.output / f"{name}.csv", index=False, lineterminator="\n")
    write_json(args.output / "diagnostics.json", diagnostics)
    provenance = {"protocol_id": spec["protocol_id"], "stage": "retrospective_development",
                  "independent_final_test": False, "trained": True, "promoted": False, "models_exported": False,
                  "run_utc": datetime.now(timezone.utc).isoformat(),
                  "versions": {"python": platform.python_version(), "numpy": np.__version__,
                               "pandas": pd.__version__, "sklearn": sklearn.__version__},
                  "runner_sha256_canonical_lf": canonical_hash(Path(__file__)),
                  "protocol_sha256_canonical_lf": canonical_hash(OUT / "protocol.json"),
                  "frozen_inputs": {k: v for k, v in spec.items() if "sha256" in k or k == "source_md5"},
                  "fit_count": 44, "constant_reference_count": 11,
                  "matrix_columns": list(x.columns), "matrix_missing_numeric": int(x.select_dtypes("number").isna().sum().sum()),
                  "artifacts_sha256_canonical_lf": {p.name: canonical_hash(p) for p in sorted(args.output.iterdir()) if p.is_file()},
                  "limitations": ["previously explored and outcome-filtered cohort", "no capture timestamps",
                                  "unknown fourth urea amount and organic N", "unverified yield grain/moisture basis",
                                  "approximate coordinates, no farm IDs or spatial buffer", "time and geography shift confounded"]}
    write_json(args.output / "run.json", provenance)
    print(pd.DataFrame(summary)[["evaluation", "method", "mae", "rmse", "r2", "bias", "coverage90", "mean_interval_width"]].to_string(index=False))


if __name__ == "__main__":
    main()
