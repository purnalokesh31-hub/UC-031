"""Cutoff and missing-data contracts for fertilizer reconstruction."""
import math
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from audit_day60_features import contribution


class Day60ContributionTests(unittest.TestCase):
    def test_includes_day60_and_excludes_day61(self):
        self.assertEqual(contribution(50, .46, 60), 23)
        self.assertEqual(contribution(50, .46, 61), 0)
        self.assertEqual(contribution(50, .18, 0), 9)

    def test_unknown_amount_is_not_a_zero(self):
        for amount in [math.nan, math.inf, -1]:
            with self.subTest(amount=amount), self.assertRaises(ValueError):
                contribution(amount, .46, 20)

    def test_positive_nutrient_dose_requires_timing_and_grade(self):
        with self.assertRaises(ValueError):
            contribution(50, .46, math.nan)
        for grade in [math.nan, -1, 1.5]:
            with self.subTest(grade=grade), self.assertRaises(ValueError):
                contribution(50, grade, 20)

    def test_observed_zero_dose_needs_no_invented_timing(self):
        self.assertEqual(contribution(0, math.nan, math.nan), 0)
        self.assertEqual(contribution(50, 0, math.nan), 0)


if __name__ == "__main__":
    unittest.main()
