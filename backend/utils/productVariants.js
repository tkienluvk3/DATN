const { randomBytes } = require("node:crypto");

async function loadProductVariants(database, productIds, activeOnly = false) {
  const variantsByProduct = new Map();
  if (!productIds.length) return variantsByProduct;

  const statusFilter = activeOnly ? "AND status = 'active'" : "";
  const [rows] = await database.query(
    `SELECT id, product_id, size, color, stock_quantity, status
     FROM product_variants
     WHERE product_id IN (?) ${statusFilter}
     ORDER BY product_id, id`,
    [productIds],
  );
  for (const row of rows) {
    const productId = Number(row.product_id);
    if (!variantsByProduct.has(productId)) variantsByProduct.set(productId, []);
    variantsByProduct.get(productId).push({
      id: Number(row.id),
      size: row.size || "",
      color: row.color || "",
      stock_quantity: Number(row.stock_quantity),
      status: row.status,
    });
  }
  return variantsByProduct;
}

async function saveProductVariants(database, productId, variants) {
  const [rows] = await database.query(
    "SELECT id FROM product_variants WHERE product_id = ?",
    [productId],
  );
  const existingIds = new Set(rows.map((row) => Number(row.id)));

  for (const variant of variants) {
    if (variant.id === null) {
      const sku = `M${productId}-${randomBytes(10).toString("hex").toUpperCase()}`;
      await database.query(
        `INSERT INTO product_variants
          (product_id, sku, size, color, stock_quantity, status)
         VALUES (?, ?, ?, ?, ?, 'active')`,
        [productId, sku, variant.size || null, variant.color || null, variant.stock_quantity],
      );
      continue;
    }

    if (!existingIds.has(variant.id)) return false;
    await database.query(
      `UPDATE product_variants
       SET size = ?, color = ?, stock_quantity = ?
       WHERE id = ? AND product_id = ?`,
      [
        variant.size || null,
        variant.color || null,
        variant.stock_quantity,
        variant.id,
        productId,
      ],
    );
  }
  return true;
}

module.exports = { loadProductVariants, saveProductVariants };
