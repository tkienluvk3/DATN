import unittest

from evaluation.calculate_bertscore import build_score_report
from evaluation.compare_bertscore import validate_comparable_reports


class EvaluationReportTests(unittest.TestCase):
    def test_build_score_report_includes_overall_scenario_and_sample_scores(self):
        report = build_score_report(
            [
                {"id": "sample-1", "scenario": "budget"},
                {"id": "sample-2", "scenario": "budget"},
                {"id": "sample-3", "scenario": "style"},
            ],
            [0.8, 0.6, 0.9],
            [0.7, 0.5, 0.8],
            [0.75, 0.55, 0.85],
            3,
            "GPT-4o-mini",
            "candidate_replies_gpt4o_mini.jsonl",
        )

        self.assertEqual(report["overall"]["f1"], 0.716667)
        self.assertEqual(report["by_scenario"]["budget"]["count"], 2)
        self.assertEqual(report["by_scenario"]["budget"]["f1"], 0.65)
        self.assertEqual(report["per_sample"][2]["id"], "sample-3")

    def test_comparison_requires_same_complete_sample_ids(self):
        complete_report = {
            "sample_ids": ["sample-1", "sample-2"],
            "samples_scored": 2,
            "dataset_samples": 2,
            "bert_model": "xlm-roberta-large",
            "language": "vi",
            "by_scenario": {"style": {"count": 2, "f1": 0.8}},
        }
        other_report = {
            **complete_report,
            "sample_ids": ["sample-1", "sample-3"],
        }

        with self.assertRaisesRegex(ValueError, "cùng các ID"):
            validate_comparable_reports(complete_report, other_report)

        partial_report = {
            **complete_report,
            "samples_scored": 1,
        }
        with self.assertRaisesRegex(ValueError, "chưa chấm đủ"):
            validate_comparable_reports(partial_report, complete_report)

    def test_comparison_requires_same_bertscore_configuration(self):
        report = {
            "sample_ids": ["sample-1"],
            "samples_scored": 1,
            "dataset_samples": 1,
            "bert_model": "xlm-roberta-large",
            "language": "vi",
            "by_scenario": {"style": {"count": 1, "f1": 0.8}},
        }
        other_report = {**report, "bert_model": "different-model"}

        with self.assertRaisesRegex(ValueError, "mô hình BERTScore khác nhau"):
            validate_comparable_reports(report, other_report)


if __name__ == "__main__":
    unittest.main()
