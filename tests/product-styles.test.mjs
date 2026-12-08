import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  loadProductStyles,
  replaceProductStyles,
} = require("../backend/utils/productStyles.js");
const {
  loadProductVariants,
  saveProductVariants,
} = require("../backend/utils/productVariants.js");

test("loadProductStyles groups style labels by product", async () => {
  const database = {
    async query(sql, params) {
      assert.match(sql, /s\.status = 'active'/);
      assert.deepEqual(params, [[3, 5]]);
      return [[
        { product_id: 3, id: 2, name: "Tối giản", slug: "toi-gian", status: "active" },
        { product_id: 5, id: 4, name: "Vintage", slug: "vintage", status: "active" },
      ]];
    },
  };

  const styles = await loadProductStyles(database, [3, 5]);

  assert.deepEqual(styles.get(3).map((style) => style.name), ["Tối giản"]);
  assert.deepEqual(styles.get(5).map((style) => style.name), ["Vintage"]);
});

test("loadProductStyles skips the query when there are no products", async () => {
  const database = {
    async query() {
      assert.fail("Should not query styles without product IDs");
    },
  };

  assert.equal((await loadProductStyles(database, [])).size, 0);
});

test("replaceProductStyles replaces all assignments and handles an empty selection", async () => {
  const calls = [];
  const database = {
    async query(sql, params) {
      calls.push({ sql, params });
    },
  };

  await replaceProductStyles(database, 9, [2, 4]);
  await replaceProductStyles(database, 10, []);

  assert.equal(calls.length, 3);
  assert.match(calls[0].sql, /^DELETE FROM product_styles/);
  assert.match(calls[1].sql, /^INSERT INTO product_styles/);
  assert.deepEqual(calls[1].params, [9, 2, 9, 4]);
  assert.match(calls[2].sql, /^DELETE FROM product_styles/);
});

test("loadProductVariants groups size, color, and stock by product", async () => {
  const database = {
    async query(sql, params) {
      assert.match(sql, /FROM product_variants/);
      assert.match(sql, /AND status = 'active'/);
      assert.deepEqual(params, [[3]]);
      return [[
        {
          id: 8,
          product_id: 3,
          size: "M",
          color: "Đen",
          stock_quantity: "4",
          status: "active",
        },
      ]];
    },
  };

  const variants = await loadProductVariants(database, [3], true);

  assert.deepEqual(variants.get(3), [
    {
      id: 8,
      size: "M",
      color: "Đen",
      stock_quantity: 4,
      status: "active",
    },
  ]);
});

test("saveProductVariants updates existing rows and inserts new combinations", async () => {
  const calls = [];
  const database = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT id")) return [[{ id: 12 }]];
      return [{ affectedRows: 1 }];
    },
  };

  const saved = await saveProductVariants(database, 3, [
    { id: 12, size: "M", color: "Đen", stock_quantity: 2 },
    { id: null, size: "L", color: "Be", stock_quantity: 5 },
  ]);

  assert.equal(saved, true);
  assert.match(calls[1].sql, /^UPDATE product_variants/);
  assert.match(calls[2].sql, /^INSERT INTO product_variants/);
  assert.match(calls[2].params[1], /^M3-[A-F0-9]{20}$/);
  assert.deepEqual(calls[2].params.slice(2), ["L", "Be", 5]);
});

test("saveProductVariants rejects variant IDs from another product", async () => {
  const database = {
    async query(sql) {
      if (sql.startsWith("SELECT id")) return [[{ id: 12 }]];
      assert.fail("Should not update a variant that belongs to another product");
    },
  };

  assert.equal(
    await saveProductVariants(database, 3, [
      { id: 99, size: "S", color: "Nâu", stock_quantity: 1 },
    ]),
    false,
  );
});
