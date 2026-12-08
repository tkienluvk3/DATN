import argparse
import json
from collections import defaultdict
from pathlib import Path
from typing import Any


EVALUATION_DIR = Path(__file__).resolve().parent
DEFAULT_DATASET = EVALUATION_DIR / "stylist_bertscore_500.jsonl"
DEFAULT_CANDIDATES = EVALUATION_DIR / "candidate_replies.jsonl"


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    rows = []
    with path.open(encoding="utf-8") as file:
        for line_number, line in enumerate(file, start=1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"{path}, dòng {line_number}: JSON không hợp lệ.") from error
            if not isinstance(row, dict):
                raise ValueError(f"{path}, dòng {line_number}: mỗi dòng phải là JSON object.")
            rows.append(row)
    return rows


def load_pairs(
    dataset_path: Path, candidates_path: Path
) -> tuple[list[dict[str, Any]], list[str], list[str]]:
    dataset = read_jsonl(dataset_path)
    candidates = read_jsonl(candidates_path)
    references_by_id = {}
    for row in dataset:
        sample_id = row.get("id")
        reference = row.get("reference_reply")
        if not isinstance(sample_id, str) or not isinstance(reference, str) or not reference.strip():
            raise ValueError("Dataset có mẫu thiếu id hoặc reference_reply hợp lệ.")
        if sample_id in references_by_id:
            raise ValueError(f"Dataset có ID bị trùng: {sample_id}")
        references_by_id[sample_id] = row

    candidates_by_id = {}
    for row in candidates:
        sample_id = row.get("id")
        candidate = row.get("candidate_reply")
        if not isinstance(sample_id, str) or not isinstance(candidate, str) or not candidate.strip():
            raise ValueError("File candidate có dòng thiếu id hoặc candidate_reply hợp lệ.")
        if sample_id in candidates_by_id:
            raise ValueError(f"File candidate có ID bị trùng: {sample_id}")
        if sample_id not in references_by_id:
            raise ValueError(f"ID không có trong dataset: {sample_id}")
        candidates_by_id[sample_id] = candidate.strip()

    if not candidates_by_id:
        raise ValueError("Chưa có candidate_reply để chấm điểm.")

    paired_rows = [
        row for row in dataset if row["id"] in candidates_by_id
    ]
    candidates_in_order = [candidates_by_id[row["id"]] for row in paired_rows]
    references_in_order = [row["reference_reply"].strip() for row in paired_rows]
    return paired_rows, candidates_in_order, references_in_order


def build_score_report(
    paired_rows: list[dict[str, Any]],
    precision: list[float],
    recall: list[float],
    f1: list[float],
    total_samples: int,
    model_label: str,
    candidate_file: str,
) -> dict[str, Any]:
    if not paired_rows or not (
        len(paired_rows) == len(precision) == len(recall) == len(f1)
    ):
        raise ValueError("Số điểm BERTScore phải khớp với số mẫu đã ghép.")

    def averages(indices: list[int]) -> dict[str, float]:
        count = len(indices)
        return {
            "precision": round(sum(precision[index] for index in indices) / count, 6),
            "recall": round(sum(recall[index] for index in indices) / count, 6),
            "f1": round(sum(f1[index] for index in indices) / count, 6),
        }

    scenario_indices: dict[str, list[int]] = defaultdict(list)
    for index, row in enumerate(paired_rows):
        scenario_indices[str(row.get("scenario", "unknown"))].append(index)

    by_scenario = {
        scenario: {"count": len(indices), **averages(indices)}
        for scenario, indices in sorted(scenario_indices.items())
    }

    return {
        "metric": "BERTScore",
        "model_label": model_label,
        "candidate_file": candidate_file,
        "bert_model": "xlm-roberta-large",
        "language": "vi",
        "samples_scored": len(paired_rows),
        "dataset_samples": total_samples,
        "samples_missing": total_samples - len(paired_rows),
        "sample_ids": [row["id"] for row in paired_rows],
        "overall": averages(list(range(len(paired_rows)))),
        "by_scenario": by_scenario,
        "per_sample": [
            {
                "id": row["id"],
                "scenario": str(row.get("scenario", "unknown")),
                "precision": round(precision[index], 6),
                "recall": round(recall[index], 6),
                "f1": round(f1[index], 6),
            }
            for index, row in enumerate(paired_rows)
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Tính BERTScore cho các câu trả lời Stylist đã được tạo."
    )
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--candidates", type=Path, default=DEFAULT_CANDIDATES)
    parser.add_argument(
        "--output",
        type=Path,
        help="Ghi điểm theo từng mẫu và tổng hợp ra file JSON.",
    )
    parser.add_argument(
        "--label",
        help="Nhãn model được ghi vào báo cáo, ví dụ Gemini hoặc GPT-4o-mini.",
    )
    parser.add_argument(
        "--check-only",
        action="store_true",
        help="Chỉ kiểm tra số lượng và ghép ID, không tải mô hình BERTScore.",
    )
    args = parser.parse_args()

    paired_rows, predictions, references = load_pairs(args.dataset, args.candidates)
    total = len(read_jsonl(args.dataset))
    print(f"So mau da cham: {len(paired_rows)}/{total}")
    print(f"Con thieu: {total - len(paired_rows)}")
    if args.check_only:
        return

    try:
        from bert_score import score
    except ImportError as error:
        raise SystemExit(
            "Chưa cài bert-score. Cài bằng: python -m pip install bert-score"
        ) from error

    precision, recall, f1 = score(
        predictions,
        references,
        model_type="xlm-roberta-large",
        lang="vi",
        verbose=True,
    )
    precision_values = [float(value) for value in precision.tolist()]
    recall_values = [float(value) for value in recall.tolist()]
    f1_values = [float(value) for value in f1.tolist()]
    report = build_score_report(
        paired_rows,
        precision_values,
        recall_values,
        f1_values,
        total,
        args.label or args.candidates.stem,
        args.candidates.name,
    )

    if args.output:
        args.output.write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    print("\nBERTScore tren cac mau hien co")
    print(f"P:  {report['overall']['precision']:.4f}")
    print(f"R:  {report['overall']['recall']:.4f}")
    print(f"F1: {report['overall']['f1']:.4f}")

    print("\nBERTScore F1 theo nhom tinh huong")
    for scenario, result in report["by_scenario"].items():
        print(f"{scenario}: {result['f1']:.4f} ({result['count']} samples)")

    if args.output:
        print(f"\nDa ghi bao cao: {args.output}")


if __name__ == "__main__":
    main()
