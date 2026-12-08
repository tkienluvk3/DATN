# Dữ liệu đánh giá BERTScore cho MÂY Stylist

`stylist_bertscore_500.jsonl` gồm chính xác 500 cặp tin nhắn/câu trả lời tham
chiếu bằng tiếng Việt được tạo **tổng hợp**. Đây không phải tập hợp hội thoại
khách hàng thực tế hay bộ dữ liệu chuẩn đã được con người gán nhãn. Mỗi dòng
JSONL có các trường:

- `id`: mã mẫu ổn định.
- `scenario`: nhóm tình huống (`occasion_style`, `budget`,
  `clothing_constraint`, `voluntary_measurements` hoặc `clarification`).
- `message`: tin nhắn người dùng gửi cho Stylist.
- `reference_reply`: câu trả lời tham chiếu để so sánh với `reply` do hệ thống tạo.
- `labels`: các thuộc tính tình huống, hữu ích khi phân nhóm kết quả.
- `synthetic`: đánh dấu mẫu được tạo tổng hợp.

Câu trả lời tham chiếu không nêu tên hoặc mã sản phẩm vì danh mục sản phẩm thực
tế có thể thay đổi. Chỉ dùng bộ dữ liệu này để đo mức độ tương đồng của phần
`reply` hội thoại do trợ lý tạo. Bộ dữ liệu **không** đánh giá các `product_ids`
được trả về có hợp lệ/phù hợp hay không, giá có chính xác không, quy trình xin
đồng ý có được thực thi không, hoặc lời khuyên về kích cỡ có an toàn không. Hãy
đánh giá riêng các khía cạnh đó bằng một bản chụp danh mục cố định và nhãn đã
được kiểm duyệt.

## Cách tính điểm

### Tạo câu trả lời từ hệ thống

Script bên dưới gửi `message` tới endpoint Stylist đang chạy, lưu `reply` theo
ID vào file JSONL được chọn bằng `--output` và có thể tiếp tục từ nơi dừng nếu
request gặp lỗi. Cần Node.js 18 trở lên, backend đang chạy, AI đã bật và một
JWT khách hàng thử nghiệm trong biến môi trường `MAY_CUSTOMER_TOKEN`.

Mỗi request tạo một hội thoại mới và ghi hội thoại vào MySQL. Dùng tài khoản
thử nghiệm, lưu ý 500 request sẽ tiêu thụ hạn mức/chi phí của nhà cung cấp AI.
`candidate_replies.jsonl` là kết quả Gemini đã có. Để tạo bộ GPT-4o-mini riêng,
trong `/admin/ai` chuyển nhà cung cấp sang OpenAI, đặt model `gpt-4o-mini` và
lưu cấu hình. Cấu hình có hiệu lực toàn hệ thống trong lúc chạy; nên thực hiện
khi không có người khác đang sử dụng Stylist.

Thử một vài mẫu trước, ghi vào file GPT riêng để không ghi đè kết quả Gemini:

```powershell
$env:MAY_CUSTOMER_TOKEN = "JWT_KHACH_HANG_THU_NGHIEM"
node evaluation\generate_stylist_candidates.mjs --dry-run --output evaluation\candidate_replies_gpt4o_mini.jsonl
node evaluation\generate_stylist_candidates.mjs --limit 5 --output evaluation\candidate_replies_gpt4o_mini.jsonl --require-provider openai --require-model gpt-4o-mini --confirm-database-writes
```

Sau khi xác nhận kết quả thử ổn, chạy tiếp toàn bộ mẫu còn thiếu. Khi hoàn tất,
chuyển cấu hình AI trong `/admin/ai` về Gemini:

```powershell
node evaluation\generate_stylist_candidates.mjs --output evaluation\candidate_replies_gpt4o_mini.jsonl --require-provider openai --require-model gpt-4o-mini --confirm-database-writes
```

Đầu ra mỗi dòng có dạng `{"id":"stylist-0001","candidate_reply":"..."}`.
Script mặc định gọi tuần tự và nghỉ 1 giây giữa các request. Nếu bị ngắt hoặc
gặp lỗi quota, sửa nguyên nhân rồi chạy lại; các ID đã lưu trong file đã chọn
sẽ được bỏ qua.

### Tính điểm

Cài thư viện nếu máy chưa có:

```powershell
python -m pip install bert-score
```

Tại thư mục gốc dự án, chạy script:

```powershell
python evaluation\calculate_bertscore.py --candidates evaluation\candidate_replies.jsonl --output evaluation\bertscore_gemini.json --label Gemini
python evaluation\calculate_bertscore.py --candidates evaluation\candidate_replies_gpt4o_mini.jsonl --output evaluation\bertscore_gpt4o_mini.json --label GPT-4o-mini
python evaluation\compare_bertscore.py --gemini evaluation\bertscore_gemini.json --gpt evaluation\bertscore_gpt4o_mini.json
```

Script ghép câu trả lời với tham chiếu bằng `id`, nên không bị lệch thứ tự.
Mỗi lần chạy chấm file candidate đã chọn và lưu báo cáo riêng, gồm P/R/F1 tổng
thể, điểm từng mẫu và F1 theo từng `scenario`. Lệnh so sánh yêu cầu hai báo cáo
có đủ cùng 500 ID để đảm bảo so sánh công bằng. Để chỉ kiểm tra số mẫu và ghép
ID mà chưa tải mô hình:

```powershell
python evaluation\calculate_bertscore.py --candidates evaluation\candidate_replies_gpt4o_mini.jsonl --check-only
```

Khi mới có một phần kết quả, điểm chỉ mô tả phần mẫu đã chạy, không đại diện
cho toàn bộ 500 mẫu. Mô hình `xlm-roberta-large` sẽ được tải khi chấm lần đầu
và cần kết nối Internet.

Khi so sánh các phiên bản hệ thống, hãy giữ cố định mô hình, tokenizer, phiên
bản BERTScore, nhà cung cấp/mô hình, prompt, bản chụp danh mục và các thiết lập
sinh văn bản. Báo cáo cả kết quả tổng thể lẫn kết quả theo từng `scenario`.
Trước khi dùng các số liệu này làm kết quả nghiên cứu chính thức, hãy nhờ người
đánh giá xác thực hoặc thay thế các câu tham chiếu tổng hợp. BERTScore đo mức độ
tương đồng, không chứng minh chất lượng hay tính chính xác của đề xuất.

Tạo lại bộ dữ liệu có tính xác định bằng lệnh:

```bash
python evaluation/generate_stylist_dataset.py
```
