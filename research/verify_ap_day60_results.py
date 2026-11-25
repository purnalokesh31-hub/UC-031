"""Independently check saved predictions against frozen roles and source labels."""
import argparse
import json
import math

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from run_ap_day60_baseline import (DEFAULT_OUTPUT, METHODS, OUT, ROOT, canonical_hash,
                                   load_matrix, verify_freeze)


def verify(output, reproduction=None):
    spec, roles = verify_freeze()
    _, labels = load_matrix(spec, roles)
    run = json.loads((output / "run.json").read_text())
    assert canonical_hash(ROOT / "run_ap_day60_baseline.py") == run["runner_sha256_canonical_lf"]
    assert canonical_hash(OUT / "protocol.json") == run["protocol_sha256_canonical_lf"]
    for filename, expected in run["artifacts_sha256_canonical_lf"].items():
        assert canonical_hash(output / filename) == expected, filename
    predictions = pd.read_csv(output / "predictions.csv", keep_default_na=False)
    aggregate = pd.read_csv(output / "metrics.csv")
    diagnostics = json.loads((output / "diagnostics.json").read_text())
    assert len(predictions) == 15690 and len(diagnostics) == 55
    assert len(aggregate) == 15 and set(predictions.method) == set(METHODS)
    assert run["fit_count"] == 44 and not run["promoted"] and not run["models_exported"]
    for (split, method), frame in predictions.groupby(["split", "method"]):
        assert not frame.row_key.duplicated().any()
        expected = roles.index[roles[split] == "test"]
        assert set(frame.row_key) == set(expected)
        np.testing.assert_allclose(frame.actual_q_ha, labels.loc[frame.row_key], rtol=0, atol=1e-12)
        block = "block_02" if split.startswith("spatial_02") else "block_01"
        assert frame.block.tolist() == roles.loc[frame.row_key, block].tolist()
        diag = next(d for d in diagnostics if d["split"] == split and d["method"] == method)
        assert diag["fit_rows"] == int((roles[split] == "fit").sum())
        assert diag["calibration_rows"] == int((roles[split] == "calibration").sum())
        assert diag["calibration_rank"] == math.ceil((diag["calibration_rows"] + 1) * .9)
        np.testing.assert_allclose(frame.predicted_q_ha - frame.lower_q_ha, diag["radius_q_ha"], atol=1e-12)
        np.testing.assert_allclose(frame.upper_q_ha - frame.predicted_q_ha, diag["radius_q_ha"], atol=1e-12)
    for (evaluation, method), frame in predictions.groupby(["evaluation", "method"]):
        assert len(frame) == (216 if evaluation == "chronological" else 1461)
        assert not frame.row_key.duplicated().any()
        row = aggregate[(aggregate.evaluation == evaluation) & (aggregate.method == method)].iloc[0]
        actual, pred = frame.actual_q_ha, frame.predicted_q_ha
        error = pred - actual
        checks = {"mae": mean_absolute_error(actual, pred), "rmse": np.sqrt(mean_squared_error(actual, pred)),
                  "r2": r2_score(actual, pred), "bias": error.mean(),
                  "coverage90": ((actual >= frame.lower_q_ha) & (actual <= frame.upper_q_ha)).mean(),
                  "mean_interval_width": (frame.upper_q_ha - frame.lower_q_ha).mean(),
                  "equal_block_mae": error.abs().groupby(frame.block).mean().mean()}
        for metric, expected in checks.items():
            np.testing.assert_allclose(row[metric], expected, rtol=0, atol=1e-11)
    if reproduction:
        for filename in run["artifacts_sha256_canonical_lf"]:
            assert canonical_hash(output / filename) == canonical_hash(reproduction / filename), filename
    print("PASS: frozen identities; all 15,690 predictions paired to exact test roles and source labels;")
    print("55 split/method diagnostics; 15 independently recomputed metric rows; all artifact hashes.")
    if reproduction:
        print("PASS: all six result artifacts reproduced identically in a second full run.")


if __name__ == "__main__":
    from pathlib import Path
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--reproduction", type=Path)
    args = parser.parse_args()
    verify(args.output, args.reproduction)
