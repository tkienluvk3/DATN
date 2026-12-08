import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(directory, "..", "backend");
const backendRequire = createRequire(path.join(backendDirectory, "package.json"));
const datasetPath = path.join(directory, "stylist_bertscore_500.jsonl");
const defaultOutputPath = path.join(directory, "candidate_replies.jsonl");
const args = new Set(process.argv.slice(2));
const limitArgIndex = process.argv.indexOf("--limit");
const limit =
  limitArgIndex === -1 ? null : Number(process.argv[limitArgIndex + 1]);
const outputArgIndex = process.argv.indexOf("--output");
const delayArgIndex = process.argv.indexOf("--delay-ms");
const delayMs =
  delayArgIndex === -1 ? 1000 : Number(process.argv[delayArgIndex + 1]);
const apiUrl = (
  process.env.MAY_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");
const token = process.env.MAY_CUSTOMER_TOKEN;
const endpoint = `${apiUrl}/api/customer/stylist/chat`;

function showHelp() {
  console.log(`Tạo câu trả lời thực tế cho dataset Stylist.

Yêu cầu:
  MAY_CUSTOMER_TOKEN       JWT của tài khoản khách hàng thử nghiệm
  MAY_API_URL              URL backend (mặc định http://localhost:5000)

Cách dùng:
  node evaluation/generate_stylist_candidates.mjs --dry-run
  node evaluation/generate_stylist_candidates.mjs --limit 5 --confirm-database-writes
  node evaluation/generate_stylist_candidates.mjs --confirm-database-writes
  node evaluation/generate_stylist_candidates.mjs --limit 5 --output evaluation/candidate_replies_gpt4o_mini.jsonl --require-provider openai --require-model gpt-4o-mini --confirm-database-writes

Tùy chọn:
  --limit <số mẫu>          Chỉ chạy số mẫu đầu tiên; mặc định chạy các mẫu còn thiếu
  --delay-ms <mili giây>    Khoảng nghỉ giữa các request; mặc định 1000
  --output <đường dẫn>      File JSONL kết quả; mặc định candidate_replies.jsonl
  --require-provider <tên>  Chỉ chạy nếu provider hiện tại khớp
  --require-model <tên>     Chỉ chạy nếu model hiện tại khớp
  --dry-run                 Kiểm tra dataset và tiến độ, không gọi API
  --confirm-database-writes Xác nhận cho phép tạo hội thoại thử nghiệm trong MySQL
  --help                    Hiển thị hướng dẫn này

Kết quả được lưu tại evaluation/candidate_replies.jsonl. Chạy lại script sẽ
bỏ qua các ID đã có kết quả và tiếp tục các mẫu còn thiếu.`);
}

function readJsonl(filePath) {
  return readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch {
        throw new Error(`JSONL không hợp lệ tại ${filePath}, dòng ${index + 1}.`);
      }
    });
}

function getOutputPath() {
  if (outputArgIndex === -1) return defaultOutputPath;
  const outputArgument = process.argv[outputArgIndex + 1];
  if (!outputArgument || outputArgument.startsWith("--")) {
    throw new Error("--output cần có đường dẫn file.");
  }
  const resolvedPath = path.resolve(outputArgument);
  if (resolvedPath.toLowerCase() === path.resolve(datasetPath).toLowerCase()) {
    throw new Error("--output không được trỏ vào file dataset tham chiếu.");
  }
  return resolvedPath;
}

function getOptionValue(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return null;
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${name} cần có giá trị.`);
  }
  return value;
}

async function verifyExpectedModel(provider, model) {
  const backendEnvPath = path.join(backendDirectory, ".env");
  if (existsSync(backendEnvPath)) {
    backendRequire("dotenv").config({ path: backendEnvPath });
  }
  const database = backendRequire("./config/database.js");
  let settings;
  try {
    const [rows] = await database.query(
      "SELECT provider, model FROM ai_recommendation_settings WHERE id = 1",
    );
    settings = rows[0];
  } finally {
    await database.end();
  }
  if (!settings) {
    throw new Error("Chưa có cấu hình AI trong database.");
  }
  if (settings.provider !== provider || settings.model !== model) {
    throw new Error(
      `Cấu hình AI hiện tại là ${settings.provider}/${settings.model}; ` +
        `yêu cầu ${provider}/${model}.`,
    );
  }
}

function loadExistingCandidates(candidatePath) {
  if (!existsSync(candidatePath)) return new Map();
  const rows = readJsonl(candidatePath);
  const candidates = new Map();
  for (const row of rows) {
    if (
      typeof row.id !== "string" ||
      typeof row.candidate_reply !== "string" ||
      !row.candidate_reply.trim() ||
      candidates.has(row.id)
    ) {
      throw new Error(
        `Kết quả hiện có không hợp lệ hoặc trùng ID: ${row.id ?? "(thiếu ID)"}`,
      );
    }
    candidates.set(row.id, row.candidate_reply);
  }
  return candidates;
}

function validateOptions(dataset) {
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) {
    throw new Error("--limit phải là số nguyên dương.");
  }
  if (!Number.isInteger(delayMs) || delayMs < 0) {
    throw new Error("--delay-ms phải là số nguyên không âm.");
  }
  if (dataset.length !== 500) {
    throw new Error(`Dataset cần có 500 mẫu, hiện có ${dataset.length}.`);
  }
  const ids = new Set();
  for (const row of dataset) {
    if (
      typeof row.id !== "string" ||
      typeof row.message !== "string" ||
      !row.message.trim() ||
      ids.has(row.id)
    ) {
      throw new Error(`Mẫu dataset không hợp lệ hoặc trùng ID: ${row.id}`);
    }
    ids.add(row.id);
  }
}

async function main() {
  if (args.has("--help")) {
    showHelp();
    return;
  }

  const dataset = readJsonl(datasetPath);
  validateOptions(dataset);
  const outputPath = getOutputPath();
  const existing = loadExistingCandidates(outputPath);
  const validIds = new Set(dataset.map((row) => row.id));
  for (const id of existing.keys()) {
    if (!validIds.has(id)) {
      throw new Error(`File kết quả có ID không thuộc dataset: ${id}`);
    }
  }

  const missing = dataset.filter((row) => !existing.has(row.id));
  const batch = missing.slice(0, limit ?? missing.length);
  console.log(`Dataset: ${dataset.length} mẫu`);
  console.log(`Đã có kết quả: ${existing.size}`);
  console.log(`Sẽ xử lý: ${batch.length}`);
  console.log(`File kết quả: ${outputPath}`);

  if (args.has("--dry-run")) return;
  if (!token) {
    throw new Error("Hãy đặt MAY_CUSTOMER_TOKEN bằng JWT tài khoản thử nghiệm.");
  }
  if (!args.has("--confirm-database-writes")) {
    throw new Error(
      "Endpoint sẽ tạo hội thoại thử nghiệm trong MySQL. Thêm --confirm-database-writes để tiếp tục.",
    );
  }
  if (typeof fetch !== "function" || typeof AbortSignal.timeout !== "function") {
    throw new Error("Cần Node.js 18 trở lên để chạy script này.");
  }
  const requiredProvider = getOptionValue("--require-provider");
  const requiredModel = getOptionValue("--require-model");
  if (Boolean(requiredProvider) !== Boolean(requiredModel)) {
    throw new Error(
      "Hãy chỉ định cả --require-provider và --require-model khi cần kiểm tra model.",
    );
  }
  if (requiredProvider && requiredModel) {
    await verifyExpectedModel(requiredProvider, requiredModel);
  }

  for (let index = 0; index < batch.length; index += 1) {
    const row = batch[index];
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message: row.message, consent: true }),
      signal: AbortSignal.timeout(90000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        `API lỗi tại ${row.id} (HTTP ${response.status}): ${
          result.message || "Không có thông tin lỗi"
        }. Kết quả trước đó được giữ lại; chạy lại để tiếp tục.`,
      );
    }
    if (typeof result.reply !== "string" || !result.reply.trim()) {
      throw new Error(
        `API không trả reply hợp lệ tại ${row.id}. Các kết quả trước đó được giữ lại.`,
      );
    }

    appendFileSync(
      outputPath,
      `${JSON.stringify({ id: row.id, candidate_reply: result.reply })}\n`,
      "utf8",
    );
    console.log(`[${index + 1}/${batch.length}] Đã lưu ${row.id}`);

    if (index + 1 < batch.length && delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  console.log("Hoàn tất tạo câu trả lời.");
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
