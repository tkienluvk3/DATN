const tolerances = { height_cm: 5, weight_kg: 5 };

function sharedMeasurements(turn, preferences = {}) {
  const values = { ...(turn.otherWearer ? {} : preferences), ...turn.measurements };
  const result = {};
  for (const [key, min, max] of [["height_cm", 80, 250], ["weight_kg", 20, 300]]) {
    const value = Number(values[key]);
    if (Number.isFinite(value) && value >= min && value <= max) result[key] = value;
  }
  return result;
}

async function findCreatorLooks(database, catalog, measurements) {
  const keys = Object.keys(measurements);
  if (!keys.length || !catalog.eligibleIds.size || catalog.turn?.wantsCards === false) return [];
  const [lookRows] = await database.query(`
    SELECT l.id, l.title, l.video_url, l.occasion, l.style_tags, l.notes,
      c.display_name AS creator_name, c.tiktok_handle, c.profile_url,
      c.height_cm, c.weight_kg, c.clothing_size, c.style_tags AS creator_style_tags
    FROM stylist_creator_looks l
    JOIN stylist_creators c ON c.id = l.creator_id
    WHERE l.status = 'active' AND c.status = 'active'
      AND c.permission_status = 'approved'
    ORDER BY l.updated_at DESC, l.id DESC

  `);
  const lookIds = lookRows.map((look) => look.id);
  let lookProductRows = [];
  if (lookIds.length) {
    [lookProductRows] = await database.query(
      `
      SELECT lp.look_id, p.slug AS id, p.name,
        category.name AS category
      FROM stylist_creator_look_products lp
      LEFT JOIN products p
        ON p.slug COLLATE utf8mb4_unicode_ci = lp.product_slug COLLATE utf8mb4_unicode_ci
        AND p.status = 'active'
      LEFT JOIN categories category ON category.id = p.category_id
      WHERE lp.look_id IN (?)
      ORDER BY lp.look_id, lp.sort_order
    `,
      [lookIds],
    );
  }
  const productsByLook = new Map();
  for (const product of lookProductRows) {
    const key = String(product.look_id);
    if (!productsByLook.has(key)) productsByLook.set(key, []);
    productsByLook.get(key).push({
      id: product.id,
      name: product.name,
      category: product.category || "Chưa phân loại",
    });
  }
  const looks = lookRows
    .map((look) => ({
      id: String(look.id),
      title: look.title,
      video_url: look.video_url,
      occasion: look.occasion || "",
      style_tags: look.style_tags || "",
      notes: look.notes || "",
      creator: {
        name: look.creator_name,
        handle: look.tiktok_handle,
        profile_url: look.profile_url,
        height_cm: look.height_cm == null ? null : Number(look.height_cm),
        weight_kg: look.weight_kg == null ? null : Number(look.weight_kg),
        clothing_size: look.clothing_size || "",
        style_tags: look.creator_style_tags || "",
      },
      products: productsByLook.get(String(look.id)) || [],
    }))
    .filter((look) => look.products.some((p) => catalog.eligibleIds.has(p.id)) &&
      look.products.every((p) => catalog.compatibleIds.has(p.id)));

  const matches = [];
  for (const look of looks) {
    const deltas = keys.map((key) => look.creator[key] == null
      ? Infinity : Math.abs(look.creator[key] - measurements[key]) / tolerances[key]);
    if (deltas.every((delta) => delta <= 1)) {
      matches.push({ look, distance: deltas.reduce((sum, delta) => sum + delta, 0) });
    }
  }
  matches.sort((a, b) => a.distance - b.distance);
  const handles = new Set();
  return matches.filter(({ look }) => {
    if (handles.has(look.creator.handle)) return false;
    handles.add(look.creator.handle);
    return true;
  }).slice(0, 2).map(({ look }) => ({
    ...look,
    matchLabel: keys.map((key) => key === "height_cm"
      ? `${look.creator.height_cm} cm` : `${look.creator.weight_kg} kg`).join(" · "),
  }));
}

module.exports = { sharedMeasurements, findCreatorLooks };
