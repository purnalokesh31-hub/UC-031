"""Outcome independence, spatial isolation and time-cutoff checks before freeze."""
import random
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from freeze_ap_day60_baseline import assign_roles, block_id, immutable_write, validate


def example_rows():
    rows = []
    for index in range(20):
        rows.append({"row_key": f"early-{index}", "year": 2018, "cutoff_date": "2018-08-01",
                     "harvest_date": "2018-11-01", "block_01": f"g{index}", "block_02": f"h{index//2}"})
    for index in range(8):
        rows.append({"row_key": f"later-{index}", "year": 2019, "cutoff_date": "2019-08-01",
                     "harvest_date": "2019-11-01", "block_01": f"g{index*4}", "block_02": f"h{index*2}"})
    return rows


class ProtocolTests(unittest.TestCase):
    def test_assignments_ignore_outcomes_and_input_order(self):
        original = example_rows()
        modified = [{**row, "yield_kg_ha": (index + 1) * 100000} for index, row in enumerate(original)]
        random.Random(99).shuffle(modified)
        self.assertEqual(assign_roles(original), assign_roles(modified))

    def test_all_spatial_roles_are_disjoint_and_exhaustive(self):
        rows = assign_roles(example_rows())
        validate(rows)
        for resolution in ["01", "02"]:
            for row in rows:
                self.assertEqual(sum(row[f"spatial_{resolution}_{fold}"] == "test" for fold in range(5)), 1)
        self.assertTrue(all(r["year"] == 2019 for r in rows if r["chronological"] == "test"))

    def test_time_partition_excludes_labels_unavailable_at_issue_date(self):
        rows = example_rows()
        rows[0]["harvest_date"] = "2019-09-01"
        assigned = assign_roles(rows)
        affected = next(r for r in assigned if r["row_key"] == rows[0]["row_key"])
        self.assertEqual(affected["chronological"], "excluded_label_not_available")

    def test_decimal_boundaries_and_negative_coordinates(self):
        self.assertEqual(block_id("17.30", "80.20", "0.1"), block_id("17.39", "80.29", "0.1"))
        self.assertNotEqual(block_id("17.29", "80.20", "0.1"), block_id("17.30", "80.20", "0.1"))
        self.assertNotEqual(block_id("-0.01", "80", "0.1"), block_id("0.01", "80", "0.1"))
        with self.assertRaises(ValueError):
            block_id("91", "80", "0.1")

    def test_frozen_outputs_cannot_be_silently_changed(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "frozen.json"
            immutable_write(path, "original\n")
            immutable_write(path, "original\n")
            with self.assertRaises(FileExistsError):
                immutable_write(path, "replacement\n")
            self.assertEqual(path.read_text(), "original\n")


if __name__ == "__main__":
    unittest.main()
