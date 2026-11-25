"""Independent numerical checks and fit-only preprocessing regression checks."""
import json
import sys
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from run_ap_day60_baseline import (OUT, conformal_radius, make_estimator, metrics,
                                   paired_block_bootstrap, category_diagnostics, verify_freeze, load_matrix)


class RunnerTests(unittest.TestCase):
    def test_frozen_json_roundtrip_and_exact_matrix_contract(self):
        spec, roles = verify_freeze()
        x, y = load_matrix(spec, roles)
        self.assertEqual(len(x), 1461)
        self.assertEqual(list(x.columns), spec["feature_contract"]["numeric"] + spec["feature_contract"]["categorical"])
        self.assertTrue(x.index.equals(y.index))
        self.assertEqual(int((roles.chronological == "test").sum()), 216)

    def test_finite_sample_conformal_rank(self):
        self.assertEqual(conformal_radius(np.arange(1, 10), np.zeros(9)), 9)
        self.assertEqual(conformal_radius(np.arange(1, 20), np.zeros(19)), 18)
        self.assertIsNone(conformal_radius([1, 2], [0, 0]))
        self.assertIsNone(conformal_radius([], []))

    def test_metrics_against_hand_calculation(self):
        frame = pd.DataFrame({"actual_q_ha": [1., 3., 5.], "predicted_q_ha": [2., 1., 5.],
                              "lower_q_ha": [1., 0., 4.], "upper_q_ha": [3., 2., 6.], "block": ["a", "a", "b"]})
        result = metrics(frame)
        self.assertAlmostEqual(result["mae"], 1.)
        self.assertAlmostEqual(result["rmse"], np.sqrt(5 / 3))
        self.assertAlmostEqual(result["r2"], 1 - 5 / 8)
        self.assertAlmostEqual(result["bias"], -1 / 3)
        self.assertAlmostEqual(result["coverage90"], 2 / 3)
        self.assertAlmostEqual(result["equal_block_mae"], .75)

    def test_paired_bootstrap_preserves_constant_difference(self):
        reference = pd.DataFrame({"row_key": ["a", "b", "c"], "split": "s", "block": ["1", "1", "2"],
                                  "actual_q_ha": [1., 3., 5.], "predicted_q_ha": [4., 6., 8.]})
        candidate = reference.copy()
        candidate["predicted_q_ha"] -= 2
        result = paired_block_bootstrap(candidate, reference)
        self.assertEqual(result["mae_difference_vs_median"], -2)
        self.assertEqual(result["ci95_low"], -2)
        self.assertEqual(result["ci95_high"], -2)
        with self.assertRaises(ValueError):
            paired_block_bootstrap(candidate.iloc[:2], reference)

    def test_fit_only_statistics_and_unknown_categories(self):
        spec = json.loads((OUT / "protocol.json").read_text())
        numeric = spec["feature_contract"]["numeric"]
        cats = spec["feature_contract"]["categorical"]
        fit = pd.DataFrame({c: [1., 3., np.nan, 5.] for c in numeric})
        for col in cats:
            fit[col] = ["A", "A", "B", "B"]
        model = make_estimator("ridge", spec)
        model.fit(fit, [10., 12., 15., 16.])
        transformer = model.named_steps["preprocess"]
        np.testing.assert_array_equal(transformer.named_transformers_["numeric"].named_steps["impute"].statistics_, [3.] * 4)
        before = model.predict(fit)
        unseen = fit.copy()
        unseen[numeric] = 99999.
        unseen[cats] = "NEW"
        model.predict(unseen)
        np.testing.assert_array_equal(before, model.predict(fit))
        self.assertTrue(all("NEW" not in c for c in transformer.named_transformers_["categorical"].categories_))
        diagnostics, flags = category_diagnostics(fit, unseen, cats)
        self.assertEqual(int(flags.sum()), 4)
        self.assertEqual(diagnostics[cats[0]]["unknown"], 4)
        without_n = make_estimator("ridge_without_n", spec)
        without_n.fit(fit, [10., 12., 15., 16.])
        changed_n = fit.copy()
        changed_n["n60_documented_mineral_kg_ha"] = 999999.
        np.testing.assert_array_equal(without_n.predict(fit), without_n.predict(changed_n))


if __name__ == "__main__":
    unittest.main()
