import argparse
import json
from pathlib import Path
from typing import Any


def read_report(path: Path) -> dict[str, Any]:
    try:
        report = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"Không đọc được báo cáo JSON hợp lệ: {path}") from error
    if not isinstance(report, dict) or report.get("metric") != "BERTScore":
        raise ValueError(f"File không phải báo cáo BERTScore: {path}")
    return report


def validate_comparable_reports(
    gemini: dict[str, Any], gpt: dict[str, Any]
) -> None:
    for label, report in (("Gemini", gemini), ("GPT-4o-mini", gpt)):
        sample_ids = report.get("sample_ids")
        if (
            not isinstance(sample_ids, list)
            or report.get("samples_scored") != report.get("dataset_samples")
            or len(sample_ids) != report.get("dataset_samples")
        ):
            raise ValueError(
                f"Báo cáo {label} chưa chấm đủ toàn bộ dataset; "
                "hãy tạo lại kết quả trên đủ 500 mẫu trước khi so sánh."
            )
    if gemini["sample_ids"] != gpt["sample_ids"]:
        raise ValueError(
            "Hai báo cáo không chấm cùng các ID hoặc khác thứ tự dataset."
        )
    if gemini.get("bert_model") != gpt.get("bert_model"):
        raise ValueError("Hai báo cáo dùng mô hình BERTScore khác nhau.")
    if gemini.get("language") != gpt.get("language"):
        raise ValueError("Hai báo cáo dùng ngôn ngữ BERTScore khác nhau.")
    if gemini["by_scenario"].keys() != gpt["by_scenario"].keys():
        raise ValueError("Hai báo cáo có các nhóm scenario khác nhau.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="So sánh báo cáo BERTScore của Gemini và GPT-4o-mini."
    )
    parser.add_argument("--gemini", type=Path, required=True)
    parser.add_argument("--gpt", type=Path, required=True)
    args = parser.parse_args()

    gemini = read_report(args.gemini)
    gpt = read_report(args.gpt)
    validate_comparable_reports(gemini, gpt)

    gemini_label = gemini.get("model_label", "Gemini")
    gpt_label = gpt.get("model_label", "GPT-4o-mini")
    gemini_f1 = gemini["overall"]["f1"]
    gpt_f1 = gpt["overall"]["f1"]
    print(f"Samples compared: {gemini['samples_scored']}/{gemini['dataset_samples']}")
    print(f"{'Model':<20} {'Precision':>12} {'Recall':>12} {'F1':>12}")
    for label, report in ((gemini_label, gemini), (gpt_label, gpt)):
        scores = report["overall"]
        print(
            f"{label:<20} {scores['precision']:>12.4f} "
            f"{scores['recall']:>12.4f} {scores['f1']:>12.4f}"
        )
    print(f"F1 difference (GPT - Gemini): {gpt_f1 - gemini_f1:+.4f}")

    print("\nF1 by scenario (GPT - Gemini)")
    for scenario in sorted(gemini["by_scenario"]):
        gemini_result = gemini["by_scenario"][scenario]
        gpt_result = gpt["by_scenario"][scenario]
        if gemini_result["count"] != gpt_result["count"]:
            raise ValueError(f"Số mẫu scenario không khớp: {scenario}")
        delta = gpt_result["f1"] - gemini_result["f1"]
        print(f"{scenario}: {delta:+.4f} ({gpt_result['count']} samples)")


if __name__ == "__main__":
    main()
