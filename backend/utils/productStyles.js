async function loadProductStyles(database, productIds, includeHidden = false) {
  const stylesByProduct = new Map();
  if (!productIds.length) return stylesByProduct;

  const statusFilter = includeHidden ? "" : "AND s.status = 'active'";
  const [rows] = await database.query(
    `SELECT ps.product_id, s.id, s.name, s.slug, s.status
     FROM product_styles ps
     JOIN styles s ON s.id = ps.style_id
     WHERE ps.product_id IN (?) ${statusFilter}
     ORDER BY ps.product_id, s.name`,
    [productIds],
  );

  for (const row of rows) {
    const productId = Number(row.product_id);
    if (!stylesByProduct.has(productId)) stylesByProduct.set(productId, []);
    stylesByProduct.get(productId).push({
      id: Number(row.id),
      name: row.name,
      slug: row.slug,
      status: row.status,
    });
  }
  return stylesByProduct;
}

async function replaceProductStyles(database, productId, styleIds) {
  await database.query("DELETE FROM product_styles WHERE product_id = ?", [
    productId,
  ]);
  if (!styleIds.length) return;

  const values = styleIds.map(() => "(?, ?)").join(", ");
  await database.query(
    `INSERT INTO product_styles (product_id, style_id) VALUES ${values}`,
    styleIds.flatMap((styleId) => [productId, styleId]),
  );
}

module.exports = { loadProductStyles, replaceProductStyles };
