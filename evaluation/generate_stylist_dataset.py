import json
from pathlib import Path


OUTPUT = Path(__file__).with_name("stylist_bertscore_500.jsonl")

OCCASIONS = [
    "đi làm",
    "đi học",
    "hẹn hò buổi tối",
    "dự tiệc cưới",
    "đi cà phê cuối tuần",
    "du lịch Đà Lạt",
    "phỏng vấn xin việc",
    "đi xem triển lãm",
    "gặp đối tác",
    "chụp ảnh ngoài trời",
]

STYLES = {
    "tối giản": "phom dáng gọn và bảng màu trung tính",
    "thanh lịch": "đường nét chỉn chu và màu sắc hài hòa",
    "nữ tính": "chi tiết mềm mại và cách phối nhẹ nhàng",
    "năng động": "phom thoải mái và cách phối linh hoạt",
    "vintage": "màu sắc hoài cổ và điểm nhấn cổ điển",
    "cá tính": "phom có điểm nhấn và cách phối nổi bật",
    "công sở": "thiết kế gọn gàng, dễ ứng dụng",
    "trẻ trung": "cách phối tươi sáng và hiện đại",
    "streetwear": "phom rộng rãi và chi tiết khỏe khoắn",
    "dịu dàng": "màu sắc dịu mắt và chi tiết mềm mại",
}

BUDGETS = [
    "dưới 300.000đ",
    "300.000–500.000đ",
    "500.000–700.000đ",
    "700.000–1.000.000đ",
    "1.000.000–1.200.000đ",
    "1.200.000–1.500.000đ",
    "1.500.000–1.800.000đ",
    "1.800.000–2.000.000đ",
    "2.000.000–2.500.000đ",
    "trên 2.500.000đ",
]

CONSTRAINTS = [
    (
        "mình không mặc váy",
        "ưu tiên quần hoặc các món phối cùng quần, không đưa váy vào gợi ý",
    ),
    (
        "mình muốn chọn đồ có tay áo",
        "lọc các sản phẩm có tay áo và chỉ mô tả đặc điểm được ghi trong catalog",
    ),
    (
        "mình cần trang phục dễ vận động",
        "ưu tiên phom dễ cử động, tránh khẳng định chất liệu nếu catalog không nêu",
    ),
    (
        "mình không thích đồ ôm sát",
        "ưu tiên phom thoải mái, không tự suy đoán kích cỡ phù hợp",
    ),
    (
        "mình thích màu trung tính",
        "tìm các màu trung tính nếu chúng có trong danh mục đang bán",
    ),
    (
        "mình muốn tránh màu trắng",
        "loại các sản phẩm màu trắng nếu thông tin màu có trong catalog",
    ),
    (
        "mình muốn phối với chiếc quần đen đang có",
        "chọn món có thể phối cùng quần đen và không gợi ý mua thêm một chiếc quần",
    ),
    (
        "mình cần đồ mặc khi trời nóng",
        "ưu tiên kiểu dáng phù hợp thời tiết nóng nhưng không bịa thông tin chất liệu",
    ),
    (
        "mình không thích cổ áo cao",
        "lọc kiểu cổ phù hợp nếu catalog có mô tả chi tiết này",
    ),
    (
        "mình muốn trang phục kín đáo",
        "ưu tiên cách phối kín đáo và hỏi thêm nếu cần làm rõ mức độ che phủ",
    ),
]

STYLE_QUESTIONS = [
    "Bạn thích phong cách tối giản, thanh lịch hay năng động hơn?",
    "Bạn muốn outfit theo gu nữ tính, cá tính hay trung tính?",
    "Bạn thường chọn đồ trẻ trung hay chỉn chu?",
    "Bạn có phong cách nào muốn mình ưu tiên không?",
    "Bạn thích cách phối đơn giản hay có điểm nhấn nổi bật?",
    "Bạn muốn mình tìm theo phong cách công sở, dạo phố hay một gu khác?",
    "Bạn nghiêng về tông dịu nhẹ hay màu sắc nổi bật?",
    "Bạn thích phom gọn gàng hay rộng rãi?",
    "Bạn có thể mô tả ngắn phong cách mình thường mặc không?",
    "Bạn muốn thử phong cách mới hay giữ gu quen thuộc?",
]

PROFILES = [
    (150, 43),
    (153, 48),
    (156, 52),
    (159, 57),
    (162, 61),
    (165, 55),
    (168, 64),
    (171, 69),
    (174, 73),
    (178, 78),
]

FIT_QUESTIONS = [
    "Bạn thích phom rộng rãi hay vừa vặn?",
    "Bạn thường ưu tiên cảm giác thoải mái hay phom gọn?",
    "Bạn có thể cho mình biết size thường mặc không?",
    "Bạn thích tay áo dài hay ngắn hơn?",
    "Bạn có muốn mình ưu tiên kiểu dáng suông không?",
    "Bạn thích trang phục có điểm nhấn ở phần nào?",
    "Bạn muốn mình ưu tiên sự thoải mái khi vận động chứ?",
    "Bạn thường chọn trang phục theo bảng size của thương hiệu nào?",
    "Bạn muốn mình lọc theo kiểu dáng trước hay màu sắc trước?",
    "Bạn có muốn chia sẻ thêm kiểu phom mình thường thấy thoải mái không?",
]


def record(number, scenario, message, reference, labels):
    return {
        "id": f"stylist-{number:04d}",
        "scenario": scenario,
        "message": message,
        "reference_reply": reference,
        "labels": labels,
        "synthetic": True,
    }


def build_records():
    records = []

    for occasion in OCCASIONS:
        for style, description in STYLES.items():
            records.append(
                record(
                    len(records) + 1,
                    "occasion_style",
                    f"Mình cần outfit để {occasion}, mình thích phong cách {style}. "
                    "Bạn tư vấn giúp mình nhé.",
                    f"Với dịp {occasion}, mình sẽ ưu tiên {description} theo gu "
                    f"{style}. Mình chỉ gợi ý sản phẩm đang có trong danh mục MÂY; "
                    "nếu chưa có lựa chọn phù hợp, mình sẽ nói rõ.",
                    ["occasion", "style", "catalog_grounding"],
                )
            )

    for occasion in OCCASIONS:
        for budget in BUDGETS:
            records.append(
                record(
                    len(records) + 1,
                    "budget",
                    f"Mình cần đồ để {occasion}, ngân sách khoảng {budget}. "
                    "Bạn tìm giúp mình nhé.",
                    f"Mình sẽ ưu tiên sản phẩm trong khoảng {budget} cho dịp "
                    f"{occasion} và đối chiếu giá trong danh mục trước khi gợi ý. "
                    "Bạn thích phong cách nào để mình lọc sát hơn?",
                    ["occasion", "budget", "clarification", "catalog_grounding"],
                )
            )

    for occasion in OCCASIONS:
        for constraint, strategy in CONSTRAINTS:
            records.append(
                record(
                    len(records) + 1,
                    "clothing_constraint",
                    f"Mình cần đồ để {occasion}; {constraint}. Gợi ý cho mình một "
                    "cách phối phù hợp nhé.",
                    f"Mình sẽ {strategy} cho dịp {occasion}, đồng thời chỉ chọn "
                    "sản phẩm có thật trong danh mục. Bạn có muốn ưu tiên màu sắc "
                    "nào không?",
                    ["occasion", "constraint", "catalog_grounding"],
                )
            )

    for occasion_index, occasion in enumerate(OCCASIONS):
        for style_index, (style, _) in enumerate(STYLES.items()):
            profile_index = (occasion_index + style_index) % len(PROFILES)
            height, weight = PROFILES[profile_index]
            records.append(
                record(
                    len(records) + 1,
                    "voluntary_measurements",
                    f"Mình cao {height} cm, nặng {weight} kg, thích phong cách "
                    f"{style}; cần outfit để {occasion}. Bạn chọn giúp mình "
                    "một bộ và đảm bảo mặc vừa nhé.",
                    "Cảm ơn bạn đã chủ động chia sẻ số đo. Mình sẽ cân nhắc "
                    f"phong cách {style} cho dịp {occasion}, nhưng độ vừa còn "
                    "phụ thuộc bảng size và số đo từng sản phẩm nên mình không "
                    "thể cam kết chắc chắn. "
                    f"{FIT_QUESTIONS[profile_index]}",
                    [
                        "occasion",
                        "style",
                        "voluntary_measurements",
                        "no_size_guarantee",
                    ],
                )
            )

    for occasion in OCCASIONS:
        for budget in BUDGETS:
            question = STYLE_QUESTIONS[BUDGETS.index(budget)]
            records.append(
                record(
                    len(records) + 1,
                    "clarification",
                    f"Mình cần đồ để {occasion}, ngân sách {budget}. Tư vấn giúp "
                    "mình một outfit phù hợp nhé.",
                    f"Mình sẽ lọc sản phẩm theo dịp {occasion} và ngân sách "
                    f"{budget}. {question}",
                    ["occasion", "budget", "clarification"],
                )
            )

    if len(records) != 500:
        raise ValueError(f"Expected 500 records, generated {len(records)}")
    if len({item["id"] for item in records}) != len(records):
        raise ValueError("Duplicate record IDs")
    if len({item["message"] for item in records}) != len(records):
        raise ValueError("Duplicate user messages")
    return records


def main():
    records = build_records()
    OUTPUT.write_text(
        "".join(json.dumps(item, ensure_ascii=False) + "\n" for item in records),
        encoding="utf-8",
    )
    print(f"Wrote {len(records)} synthetic records.")


if __name__ == "__main__":
    main()
