const { loadProductStyles } = require("./productStyles");
const { selectCandidates, prepareStylistTurn, normalize } = require("./stylistMatching");

async function loadStylistCatalog(database, history, message, limit, preferences = {}) {
  const [rows] = await database.query(`
    SELECT p.id AS product_id, p.slug AS id, p.name, p.gender_target, p.material,
      p.description, p.base_price, p.sale_price, c.name AS category, b.name AS brand,
      (SELECT image_url FROM product_images WHERE product_id = p.id
       ORDER BY is_primary DESC, sort_order, id LIMIT 1) AS image
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.status = 'active'
    ORDER BY p.created_at DESC, p.id DESC
  `);
  const stylesByProduct = await loadProductStyles(database, rows.map((p) => Number(p.product_id)));
  const catalog = rows.map((row) => {
    const styles = (stylesByProduct.get(Number(row.product_id)) || []).map((s) => s.name);
    return {
      id: row.id, name: row.name, gender_target: row.gender_target, material: row.material || "",
      description: (row.description || "").slice(0, 450), category: row.category || "",
      price: Number(row.sale_price ?? row.base_price),
      oldPrice: row.sale_price == null ? null : Number(row.base_price),
      partner: row.brand || "MÂY", image: row.image, styles, style: styles[0] || "", tone: "sand",
    };
  });
  const context = typeof preferences.style === "string" && preferences.style.trim()
    ? [{ role: "user", content: preferences.style }, ...history] : history;
  const turn = prepareStylistTurn(context, message);
  const budget = preferences.budget;
  if (budget != null && budget !== "" && Number.isFinite(Number(budget)) && Number(budget) >= 0) {
    turn.budget = Math.min(turn.budget ?? Infinity, Number(budget));
  }
  const { products, alternatives, compatibleIds, criteria, plainLookup } = selectCandidates(catalog, context, message, turn);
  const pool = products.length >= 3 ? products : [...products, ...alternatives];
  // Keep a representative of each eligible garment before filling the model's shortlist.
  const firstByType = new Map();
  for (const p of pool) if (!firstByType.has(p.garment)) firstByType.set(p.garment, p);
  const shortlist = [...new Set([...products.slice(0, 3), ...firstByType.values(), ...pool])].slice(0, limit);
  return {
    products: shortlist, eligibleIds: new Set(pool.map((p) => p.id)), compatibleIds, criteria, turn,
    plainLookup: plainLookup && !preferences.occasion,
  };
}

function catalogPrompt({ products, criteria, turn }, limit) {
  const details = products.map(({ id, name, audience, garment, styles, material, price, description, alternativeFor, outfitAlternative }) =>
    ({ id, name, audience, garment, styles, material, price, description, alternativeFor, outfitAlternative }));
  return `Tiêu chí đã nhận diện: ${criteria.join(" · ") || "chưa xác định"}.
Nhu cầu hiện tại: ${turn.query}. ${turn.accepted ? "Khách vừa đồng ý. Thực hiện lời mời ở lượt trước ngay trong câu trả lời." : ""}
${turn.broad ? "Khách cần cách phối cả bộ. Chọn áo, món mặc dưới và lớp khoác hoặc phụ kiện ăn ý nếu có. Bỏ các lọc món và phong cách từ yêu cầu cũ." : ""}
Đưa ra một cách phối cụ thể hợp dịp, giải thích ngắn cách kết hợp màu, chất liệu hoặc lớp áo. Khi khách muốn xem đồ, chọn ít nhất 3 lựa chọn nếu có đủ mẫu phù hợp, tối đa ${limit}, trừ khi khách muốn ít hơn. Ưu tiên mẫu khớp, có thể dùng phương án gần nhất được đánh dấu alternativeFor và giải thích điểm khác. Tôn trọng yêu cầu bắt buộc gồm đối tượng, loại trừ, màu, size và ngân sách. Nếu không có sản phẩm thích hợp, vẫn gợi ý cách phối thực tế bằng các món khách có thể đã có, phân biệt với hàng đang bán. Trả lời luôn trước khi hỏi thêm. Với câu hỏi thông tin hoặc lời chào, có thể trả mảng rỗng. Không tự đặt tên, giá, phong cách hoặc khẳng định vừa size. Số đo chỉ dùng khi khách chia sẻ để tham khảo.
Danh mục: ${JSON.stringify(details)}`;
}

function fillChoices(selected, available, goal, broad) {
  const choices = [...selected];
  const slots = broad ? ["Áo", "Món mặc dưới", "Lớp khoác", "Giày", "Túi", "Phụ kiện"] : [];
  for (const slot of slots) {
    if (choices.length >= goal) break;
    if (!choices.some((p) => p.outfitRole === slot)) {
      const item = available.find((p) => p.outfitRole === slot);
      if (item) choices.push(item);
    }
  }
  for (const item of available) {
    if (choices.length >= goal) break;
    if (!choices.includes(item)) choices.push(item);
  }
  return choices;
}

function groundedAdvice(products, broad, brief = "") {
  if (!products.length) return "Mình chưa thấy mẫu phù hợp trong cửa hàng. Bạn vẫn có thể thử phối một chiếc áo trơn với món mặc dưới bạn hay dùng, rồi chọn giày cùng tông với một trong hai món.";
  const top = products.find((p) => p.outfitRole === "Áo");
  const bottom = products.find((p) => p.outfitRole === "Món mặc dưới");
  if (broad && top && bottom) {
    const layer = products.find((p) => p.outfitRole === "Lớp khoác");
    const occasion = /\bdi hoc\b/.test(brief) ? "Đi học, bạn có thể" : "Bạn thử";
    const finish = layer ? `Khi ra ngoài, bạn có thể khoác thêm ${layer.name}.` : "Một đôi sneaker trơn sẽ dễ kết hợp với hai món này.";
    return `${occasion} phối ${top.name} với ${bottom.name}. ${finish}`;
  }
  return `Bạn có thể bắt đầu với ${products[0].name}.${products.length > 1 ? " Mình để thêm vài lựa chọn bên dưới để bạn so sánh." : ""}`;
}

function resolveSelection(answer, catalog, limit) {
  const byId = new Map(catalog.products.map((p) => [p.id, p]));
  const { broad, accepted, query, history } = catalog.turn;
  if (!catalog.turn.wantsCards) return { reply: answer.reply.trim() || "Mình vẫn ở đây khi bạn cần tư vấn thêm nhé.", products: [] };
  const requestedCount = normalize(query).match(/\b(1|mot|2|hai|3|ba) (?:lua chon|mon|mau|san pham)\b/);
  const counts = { mot: 1, hai: 2, ba: 3 };
  const cap = requestedCount ? Math.min(limit, counts[requestedCount[1]] || Number(requestedCount[1])) : limit;
  const ids = [...new Set(answer.product_ids)];
  let products = ids.filter((id) => byId.has(id)).slice(0, cap).map((id) => byId.get(id));
  const constraints = normalize([...history.filter((m) => m.role === "user").map((m) => m.content), query].join(" "));
  const needsModelCheck = /\b(?:size|mau (?:den|trang|xanh|do|hong|tim|vang|nau|be)|mau sac|ngan sach ca bo|tong (?:gia|khong qua)|chong nuoc)\b/.test(constraints);
  const canFill = !needsModelCheck && (catalog.plainLookup || broad || accepted);
  if (canFill) {
    const exact = catalog.products.filter((p) => !p.alternativeFor);
    const near = catalog.products.filter((p) => p.alternativeFor);
    const goal = Math.min(cap, 3);
    if ((broad || near.some((p) => p.outfitAlternative)) && goal > 1) {
      const ranked = [...new Set([...products, ...exact, ...near])];
      products = fillChoices([], ranked, Math.min(cap, Math.max(goal, products.length)), true);
    } else {
      products = fillChoices(products.filter((p) => !p.alternativeFor), exact, goal, false);
      products = fillChoices(products, [...new Set([...ids.map((id) => byId.get(id)).filter(Boolean), ...near])], goal, false);
    }
  }
  let reply = answer.reply.trim();
  const replaced = ids.some((id) => !products.some((p) => p.id === id));
  const completedOutfit = (broad || products.some((p) => p.outfitAlternative)) &&
    products.some((p) => p.outfitRole === "Áo") && products.some((p) => p.outfitRole === "Món mặc dưới") &&
    ids.length < 2;
  if (!reply || replaced || completedOutfit || (accepted && /\?\s*$/.test(reply) && !ids.length) || (!ids.length && products.length)) {
    reply = groundedAdvice(products, broad || completedOutfit, constraints);
  }
  if (!catalog.products.length && reply.endsWith("?")) reply = `${groundedAdvice([], broad)} ${reply}`;
  if (products.some((p) => p.alternativeFor)) {
    const missing = [...new Set(products.flatMap((p) => p.alternativeFor || []))];
    reply += ` Mình có kèm phương án gần nhất vì chưa đủ mẫu khớp ${missing.join(", ")}. Bạn có thể xem điểm khác trên thẻ.`;
  }
  return { reply, products };
}

module.exports = { loadStylistCatalog, catalogPrompt, resolveSelection };
