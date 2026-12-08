import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { selectCandidates } = require("../backend/utils/stylistMatching");
const { prepareStylistTurn } = require("../backend/utils/stylistMatching");
const { findCreatorLooks, sharedMeasurements } = require("../backend/utils/stylistLooks");
const { loadStylistCatalog, resolveSelection } = require("../backend/utils/stylistCatalog");

function item(id, name, category, target, styles = []) {
  return { id, name, category, gender_target: target, styles, price: 220000 };
}
const catalog = [
  item("linen", "Áo sơ mi linen", "Áo nam", "men", ["Tối giản"]),
  item("oxford", "Sơ mi Oxford", "Áo", "men", ["Công sở"]),
  item("tee", "Áo thun oversize", "Áo", "men", ["Streetwear"]),
  item("jeans", "Quần jeans ống rộng", "Quần", "men", ["Streetwear"]),
  item("trousers", "Quần tây", "Quần", "men", ["Công sở"]),
  item("women", "Sơ mi lụa nữ", "Áo", "women", ["Tối giản"]),
  item("skirt", "Chân váy jeans", "Váy", "women", ["Vintage"]),
  item("shirt-jacket", "Áo khoác jeans", "Áo", "men", ["Streetwear"]),
  item("shared", "Áo sơ mi unisex", "Áo", "unisex", ["Tối giản"]),
  item("legacy", "Sơ mi nam", "Áo", null),
  item("unknown", "Sơ mi Oxford", "Áo", null),
  item("wrong", "Áo sơ mi nữ", "Áo", "men"),
  item("default-target", "Sơ mi nữ", "Áo", "unisex"),
  item("kids", "Sơ mi cho bé trai", "Áo", "kids"),
  item("shoes", "Giày nam", "Giày", "men"),
];
catalog[0].description = "Phối cùng quần jeans và chân váy.";
const turn = (content, role = "user") => ({ role, content });
function ids(query, history = []) {
  return selectCandidates(catalog, history, query).products.map((p) => p.id).sort();
}

const cases = [
  ["Tìm quần áo nam", ["linen", "oxford", "tee", "jeans", "trousers", "shirt-jacket", "legacy"]],
  ["Chỉ lấy đồ nam, không lấy đồ nữ", ["linen", "oxford", "tee", "jeans", "trousers", "shirt-jacket", "legacy"]],
  ["Tìm áo sơ mi nam", ["linen", "oxford", "legacy"]],
  ["Tìm quần áo nam, cụ thể là áo sơ mi", ["linen", "oxford", "legacy"]],
  ["Áo khoác jeans nam", ["shirt-jacket"]],
  ["tim ao so mi NAM", ["linen", "oxford", "legacy"]],
  ["Tìm áo sơ mi nam, không lấy áo sơ mi nữ", ["linen", "oxford", "legacy"]],
  ["Tìm áo sơ mi nam hoặc unisex", ["linen", "oxford", "legacy", "shared"]],
  ["Tìm áo sơ mi unisex", ["shared"]],
  ["Tôi là nữ, mua sơ mi cho bạn trai", ["linen", "oxford", "legacy"]],
  ["Mình là nam nhưng muốn mua sơ mi cho bạn gái", ["women"]],
  ["Mình là nữ, đang tìm áo sơ mi nam", ["linen", "oxford", "legacy"]],
  ["Không biết nên chọn sơ mi nào cho nam", ["linen", "oxford", "legacy"]],
  ["Sơ mi nữ và quần tây nam", ["women", "trousers"]],
  ["Áo nam phong cách tối giản", ["linen"]],
  ["Áo nam phong cách nữ tính", []],
  ["Quần nam street style", ["jeans"]],
  ["Áo thun nam form rộng", ["tee"]],
  ["Quần ống rộng nam", ["jeans"]],
  ["Áo thun và quần jeans ống rộng cho nam", ["tee", "jeans"]],
  ["Lựa áo sơ mi nam", ["linen", "oxford", "legacy"]],
  ["Quần jeans nữ", []],
  ["Tìm áo polo nam", []],
  ["Áo sơ mi nam kiểu Vintage", []],
  ["Áo thun Việt Nam", ["tee"]],
];
for (const [query, expected] of cases) {
  test(query, () => assert.deepEqual(ids(query), expected.toSorted()));
}

test("follow-ups retain the target and ignore suggestions in assistant prose", () => {
  const history = [turn("Tìm quần áo nam"), turn("Bạn cần áo nữ hay unisex?", "assistant")];
  assert.deepEqual(ids("Có áo sơ mi không?", history), ["legacy", "linen", "oxford"]);
  history.push(turn("Áo sơ mi"));
  assert.deepEqual(ids("Đổi sang nữ nhé", history), ["women"]);
  assert.deepEqual(ids("unisex cũng được", history), ["legacy", "linen", "oxford", "shared"]);
  assert.deepEqual(ids("Xem quần tây", history), ["trousers"]);
  assert.deepEqual(ids("Xem áo sơ mi", [turn("Tìm quần jeans ống rộng nam")]), ["legacy", "linen", "oxford"]);
});

test("a dynamic catalog style matches a whole phrase", () => {
  const p = item("p", "Sơ mi", "Áo", "men", ["Academia"]);
  assert.deepEqual(selectCandidates([...catalog, p], [], "Sơ mi nam academia").products.map((x) => x.id), ["p"]);
});

test("active products are matched before the prompt size limit applies", async () => {
  const rows = Array.from({ length: 125 }, (_, i) => ({
    id: String(i), product_id: i + 1, name: "Sơ mi nữ", category: "Áo", gender_target: "women",
    base_price: 500000,
  }));
  rows.push({ product_id: 200, id: "last", name: "Áo sơ mi nam", category: "Áo",
    gender_target: "men", sale_price: 199000, base_price: 350000 });
  const db = { async query(sql) {
    if (sql.includes("FROM product_styles")) return [[{ product_id: 200, name: "Tối giản" }]];
    assert.match(sql, /p\.status = 'active'/);
    assert.doesNotMatch(sql, /ORDER BY p\.created_at[^;]*LIMIT/i);
    return [rows];
  } };
  const result = await loadStylistCatalog(db, [], "áo sơ mi nam tối giản", 3);
  assert.deepEqual(result.products.map((p) => [p.id, p.audience, p.garment, p.price]),
    [["last", "Nam", "Áo sơ mi", 199000]]);
});

test("only eligible IDs can reach the cards, in model order, with matching prose on rejection", () => {
  const found = selectCandidates(catalog, [], "áo sơ mi nam");
  const { products, reply } = resolveSelection({
    reply: "Mình đã chọn sơ mi lụa nữ.", product_ids: ["oxford", "women", "ghost", "linen", "oxford"],
  }, found, 3);
  assert.deepEqual(products.map((p) => p.id), ["oxford", "linen", "legacy"]);
  assert.match(reply, /Oxford/);
  assert.doesNotMatch(reply, /lụa nữ/);
  const fallback = resolveSelection({ reply: "", product_ids: ["wrong"] }, found, 3);
  assert.deepEqual(fallback.products.map((p) => p.id).sort(), ["legacy", "linen", "oxford"]);
  const withColor = selectCandidates(catalog, [], "áo sơ mi nam màu xanh");
  assert.deepEqual(resolveSelection({ reply: "", product_ids: ["wrong"] }, withColor, 3).products, []);
});

const screenshotCatalog = [
  ...catalog,
  item("w-tee", "Áo thun trắng nữ", "Áo", "women", ["Basic"]),
  item("w-pants", "Quần tây nữ", "Quần", "women"),
  item("w-cardigan", "Cardigan nữ", "Áo khoác", "women"),
];

test("switching from trousers to open outfit advice discards the stale garment and style", () => {
  const history = [turn("Tìm quần nam phong cách Hàn Quốc"), turn("Bạn thích mẫu quần nào?", "assistant")];
  const query = "tôi nam 1m6 nhưng chưa biết mua món đồ nào phù hợp.";
  const found = selectCandidates(screenshotCatalog, history, query);
  assert.deepEqual(found.criteria, ["Nam"]);
  const result = resolveSelection({ reply: "Mình gợi ý quần jeans.", product_ids: ["jeans"] }, found, 6);
  assert.deepEqual(result.products.map((p) => p.outfitRole), ["Áo", "Món mặc dưới", "Lớp khoác"]);
  assert.equal(result.products.every((p) => p.audience === "Nam"), true);
});

test("a new recipient, occasion and follow-up keep the current brief", () => {
  const history = [turn("Tôi muốn tìm quần nam Hàn Quốc"), turn("Có quần nam nhé.", "assistant")];
  const request = "tôi muốn tìm đồ cho nữ mang đi học đi chơi, bạn gái cao m6 48 kg gợi ý tôi mang như nào";
  for (const [query, messages] of [[request, history],
    ["bạn gợi ý tôi xem nên mua đồ sao", [...history, turn(request), turn("Mình sẽ gợi ý.", "assistant")]]]) {
    const found = selectCandidates(screenshotCatalog, messages, query);
    assert.ok(found.criteria.includes("Nữ"));
    assert.ok(!found.criteria.includes("Quần") && !found.criteria.includes("Hàn Quốc"));
    assert.deepEqual(sharedMeasurements(found.turn, { height_cm: 188, weight_kg: 90 }), { height_cm: 160, weight_kg: 48 });
    const { products, reply } = resolveSelection({ reply: "", product_ids: [] }, found, 6);
    assert.deepEqual(products.map((p) => p.outfitRole), ["Áo", "Món mặc dưới", "Lớp khoác"]);
    assert.ok(products.every((p) => p.audience === "Nữ"));
    assert.match(reply, /phối/);
  }
});

test("yes acts on the last invitation, even when the model returns no IDs or just repeats its question", () => {
  const history = [turn("Tôi nam muốn mua quần jeans"), turn(
    "Quần jeans này dễ phối. Bạn có muốn mình chọn thêm áo để phối với chiếc quần này không?", "assistant")];
  const found = selectCandidates(catalog, history, "Có ạ");
  const result = resolveSelection({ reply: "Bạn muốn mình gợi ý không?", product_ids: [] }, found, 6);
  assert.ok(found.turn.accepted);
  assert.ok(found.criteria.includes("Áo") && !found.criteria.includes("Quần jeans"));
  assert.equal(result.products.length, 3);
  assert.ok(result.products.every((p) => ["Áo", "Lớp khoác"].includes(p.outfitRole) && p.audience === "Nam"));
  assert.ok(result.reply.length && !result.reply.endsWith("?"));
});

test("near matches stay within the garment family, explicit exclusions, audience and price cap", () => {
  const found = selectCandidates(catalog, [], "Áo polo nam dưới 300k, không lấy áo khoác");
  assert.equal(found.products.length, 0);
  assert.ok(found.alternatives.length > 0);
  assert.ok(found.alternatives.every((p) => p.outfitRole === "Áo" && p.audience === "Nam" && p.alternativeFor.includes("Áo polo")));
  assert.deepEqual(selectCandidates(catalog, [], "Áo polo nam dưới 200k").alternatives, []);
  assert.deepEqual(selectCandidates(catalog, [], "Chỉ lấy áo polo nam").alternatives, []);
});

test("creator inspiration requires a close approved look on all shared dimensions; a matching shirt can belong to a full outfit", async () => {
  const found = { eligibleIds: new Set(["top"]), compatibleIds: new Set(["top", "pants"]) };
  const looks = [
    [1, "An", 160, 49], [2, "Bình", 165, 53], [3, "Xa", 160, 58],
    [4, "Thiếu", 160, null], [5, "Sai", 160, 48], [6, "An", 159, 51],
  ].map(([id, tiktok_handle, height_cm, weight_kg]) => ({ id, tiktok_handle, height_cm, weight_kg }));
  const db = { async query(sql) {
    if (sql.includes("FROM stylist_creator_looks")) {
      assert.match(sql, /permission_status = 'approved'/);
      return [looks];
    }
    return [looks.flatMap(({ id }) => [{ look_id: id, id: "top" }, { look_id: id, id: id === 5 ? "wrong-audience" : "pants" }])];
  } };
  const close = await findCreatorLooks(db, found, { height_cm: 160, weight_kg: 48 });
  assert.deepEqual(close.map((look) => look.id), ["1", "2"]);
  assert.equal(close[0].matchLabel, "160 cm · 49 kg");
  assert.deepEqual(await findCreatorLooks(db, found, { height_cm: 180 }), []);
  assert.deepEqual(await findCreatorLooks(db, found, {}), []);
  assert.deepEqual(sharedMeasurements(prepareStylistTurn([], "Tìm áo cho bạn gái"), { height_cm: 180 }), {});
});
