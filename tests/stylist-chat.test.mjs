import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const router = require("../backend/routes/customer");
const pool = require("../backend/config/database");
const jwt = require("../backend/node_modules/jsonwebtoken");

function chat(url, body, token = "") {
  const req = { url, method: "POST", body, ip: "test", get: () => token && `Bearer ${token}` };
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(data) { resolve({ status: this.statusCode, data }); },
    };
    router.handle(req, res, (err) => reject(err || new Error("Missing chat route")));
  });
}

test("guest and signed-in chat enforce the same catalog restrictions through the router", async (t) => {
  const keys = ["CUSTOMER_JWT_SECRET", "OPENAI_API_KEY", "GEMINI_API_KEY"];
  for (const key of keys) {
    const before = process.env[key];
    process.env[key] = "local-test-only";
    t.after(() => {
      if (before === undefined) delete process.env[key];
      else process.env[key] = before;
    });
  }
  const token = jwt.sign({ sub: "7", role: "customer" }, process.env.CUSTOMER_JWT_SECRET);
  const catalog = [
    { product_id: 1, id: "oxford-men", name: "Sơ mi Oxford nam", gender_target: "men" },
    { product_id: 2, id: "silk-women", name: "Sơ mi lụa nữ", gender_target: "women" },
    { product_id: 3, id: "men-tee", name: "Áo thun nam", gender_target: "men" },
  ].map((p) => ({ ...p, category: "Áo", base_price: 210000 }));
  const loggedIds = [];
  const savedReplies = [];
  let provider = "openai";
  t.mock.method(pool, "query", async (sql, params) => {
    if (sql.includes("ai_recommendation_settings")) return [[{ provider, enabled: 1, model: "test", system_prompt: "" }]];
    if (sql.includes("FROM users") || sql.includes("FROM stylist_conversations")) return [[{ id: 7 }]];
    if (sql.includes("FROM stylist_messages")) return [[{ role: "user", content: "Tìm quần áo nam" }]];
    if (sql.includes("FROM products p")) return [catalog];
    if (sql.includes("FROM product_styles")) return [[]];
    if (sql.includes("FROM stylist_creator_looks")) {
      assert.match(sql, /permission_status = 'approved'/);
      return [[{ id: 1, title: "Outfit Oxford", creator_name: "An", tiktok_handle: "an", height_cm: 161 },
        { id: 2, title: "Outfit hỗn hợp", height_cm: 160 }]];
    }
    if (sql.includes("FROM stylist_creator_look_products")) return [[
      { look_id: 1, id: "oxford-men" }, { look_id: 2, id: "oxford-men" }, { look_id: 2, id: "silk-women" },
    ]];
    if (sql.includes("recommendation_logs")) { loggedIds.push(JSON.parse(params[0])); return [{}]; }
    assert.fail(sql);
  });
  t.mock.method(pool, "getConnection", async () => ({
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async query(sql, params) {
      if (sql.includes("recommendation_logs")) loggedIds.push(JSON.parse(params[1]));
      if (sql.includes("INSERT INTO stylist_messages")) savedReplies.push(params[7]);
      return [{ insertId: 7 }];
    },
  }));
  const modelRequests = t.mock.method(globalThis, "fetch", async (_, options) => {
    const body = JSON.parse(options.body);
    const prompt = provider === "gemini" ? body.systemInstruction.parts[0].text : body.messages[0].content;
    assert.doesNotMatch(prompt, /silk-women|Outfit hỗn hợp/);
    if (prompt.includes("Quần jogger")) {
      assert.doesNotMatch(prompt, /oxford-men/);
      const advice = JSON.stringify({ reply: "Bạn có thể phối jogger sẵn có với áo thun trơn và sneaker.", product_ids: [] });
      return Response.json(provider === "gemini" ? { candidates: [{ content: { parts: [{ text: advice }] } }] } :
        { choices: [{ message: { content: advice } }] });
    }
    assert.match(prompt, /oxford-men/);
    assert.match(prompt, /"alternativeFor":\["Áo sơ mi"\]/);
    const text = JSON.stringify({ reply: "Chọn mẫu lụa nữ", product_ids: ["silk-women", "oxford-men"], creator_look_ids: ["2", "1"] });
    return Response.json(provider === "gemini" ? { candidates: [{ content: { parts: [{ text }] } }] } :
      { choices: [{ message: { content: text } }] });
  });

  for (const guest of [true, false]) {
    provider = guest ? "openai" : "gemini";
    const path = guest ? "/stylist/guest-chat" : "/stylist/chat";
    const context = guest ? { history: [{ role: "user", content: "Tìm quần áo nam" }] }
      : { conversation_id: 7, preferences: { height_cm: 160 } };
    const result = await chat(path, { consent: true, message: "Áo sơ mi", ...context }, token);
    assert.equal(result.status, 200);
    assert.deepEqual(result.data.products.map(({ id, garment, audience }) => [id, garment, audience]),
      [["oxford-men", "Áo sơ mi", "Nam"], ["men-tee", "Áo thun", "Nam"]]);
    assert.deepEqual(result.data.products[1].alternativeFor, ["Áo sơ mi"]);
    assert.doesNotMatch(result.data.reply, /lụa nữ/);
    if (!guest) {
      assert.deepEqual(result.data.creatorLooks.map((look) => look.id), ["1"]);
      assert.equal(savedReplies.at(-1), result.data.reply);
    } else assert.deepEqual(result.data.creatorLooks, []);
    const empty = await chat(path, { consent: true, message: "Quần jogger nam", ...context }, token);
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.data.products, []);
    assert.match(empty.data.reply, /phối jogger/);
    assert.deepEqual(empty.data.creatorLooks, []);
  }
  assert.equal(modelRequests.mock.callCount(), 4);
  assert.deepEqual(loggedIds, [["oxford-men", "men-tee"], [], ["oxford-men", "men-tee"], []]);
});
