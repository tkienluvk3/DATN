// Use the same garment vocabulary for the customer's words and the catalog.
// Parents let “áo” include a polo while keeping “sơ mi” specific.
const garmentTypes = [
  ["Trang phục", null, "quần áo|trang phục|áo quần|clothing"],
  ["Áo", "Trang phục", "áo|tops?"],
  ["Quần", "Trang phục", "quần|pants|trousers"],
  ["Váy", "Trang phục", "váy"],
  ["Chân váy", "Váy", "chân váy|skirts?"],
  ["Đầm", "Váy", "đầm|váy liền|dresses|dress"],
  ["Áo sơ mi", "Áo", "sơ mi|somi|button down|button up|shirts?"],
  ["Áo thun", "Áo", "áo thun|áo phông|t shirts?|tshirts?|tees?"],
  ["Áo polo", "Áo", "polo"],
  ["Áo khoác", "Áo", "áo khoác|jackets?|coats?"],
  ["Blazer", "Áo khoác", "blazers?"],
  ["Bomber", "Áo khoác", "bombers?"],
  ["Áo cardigan", "Áo khoác", "cardigans?"],
  ["Áo hoodie", "Áo", "hoodies?"],
  ["Áo sweater", "Áo", "sweaters?|sweatshirts?"],
  ["Áo len", "Áo", "áo len"],
  ["Áo dài", "Trang phục", "áo dài"],
  ["Áo gile", "Áo", "gile|gi lê|ghi lê"],
  ["Áo chống nắng", "Áo khoác", "áo chống nắng"],
  ["Áo croptop", "Áo", "crop tops?|croptops?"],
  ["Áo hai dây", "Áo", "hai dây|2 dây|camisoles?"],
  ["Áo ba lỗ", "Áo", "ba lỗ|3 lỗ|tank tops?"],
  ["Quần jeans", "Quần", "quần jeans?|quần bò|jeans"],
  ["Quần tây", "Quần", "quần tây|quần âu|quần vải|dress pants|slacks"],
  ["Quần short", "Quần", "quần ngắn|quần đùi|quần soóc|shorts?"],
  ["Quần kaki", "Quần", "quần kaki|quần khaki|chinos?"],
  ["Quần jogger", "Quần", "joggers?"],
  ["Quần legging", "Quần", "leggings?"],
  ["Quần cargo", "Quần", "quần túi hộp|cargo"],
  ["Bộ đồ", "Trang phục", "bộ đồ|đồ bộ|set đồ bộ|bộ quần áo|bộ thể thao|jumpsuits?"],
  ["Giày", null, "giày|sneakers?|shoes?"],
  ["Túi", null, "túi xách|túi đeo|túi tote|handbags?"],
  ["Phụ kiện", null, "phụ kiện|thắt lưng|dây nịt|khăn choàng|mũ|nón"],
];

const audiences = [
  ["Nam", null, "nam|men|mens|male|đàn ông|con trai|bạn trai|anh trai|em trai|chồng|cho bố|cho ba"],
  ["Nữ", null, "nữ|women|womens|female|phụ nữ|con gái|bạn gái|chị gái|em gái|vợ|cho mẹ"],
  ["Unisex", null, "unisex|phi giới tính"],
  ["Trẻ em", null, "trẻ em|trẻ con|trẻ nhỏ|em bé|bé trai|bé gái|kids|children"],
];
const targetLabels = { men: "Nam", women: "Nữ", unisex: "Unisex", kids: "Trẻ em" };
const fits = [
  ["Oversize", null, "oversized?|form rộng|phom rộng|dáng rộng"],
  ["Ống rộng", null, "ống rộng|wide leg"],
  ["Ống suông", null, "ống suông|straight leg"],
  ["Ôm dáng", null, "ôm dáng|dáng ôm|bodycon|slim fit"],
  ["Tay dài", null, "tay dài|dài tay|long sleeve"],
  ["Tay ngắn", null, "tay ngắn|ngắn tay|short sleeve"],
];
const fabrics = [
  ["Denim", null, "jeans?|denim|quần bò|áo bò"],
  ["Linen", null, "linen|vải lanh"],
  ["Cotton", null, "cotton"], ["Kaki", null, "kaki|khaki"],
  ["Lụa", null, "lụa|silk"], ["Len", null, "áo len|vải len|wool"],
];
const styleGroups = [
  ["Tối giản", "minimalist|minimalism|minimal"],
  ["Streetwear", "street style|đường phố"],
  ["Công sở", "officewear"], ["Thanh lịch", "elegant"],
  ["Năng động", "sporty"], ["Nữ tính", "feminine"],
  ["Vintage", ""], ["Smart casual", ""], ["Casual", ""], ["Basic", "cơ bản"],
  ["Y2K", ""], ["Hàn Quốc", "korean style"], ["Preppy", ""], ["Boho", "bohemian"],
];

function normalize(value = "") {
  return String(value ?? "").toLowerCase()
    .replace(/\bnăm(?=\s|$)/gu, " year ").replace(/đậm/gu, "dark").replace(/lựa/gu, "chon")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d")
    .replace(/[-_/]/g, " ").replace(/\s+/g, " ").trim();
}

function dictionary(definitions) {
  return definitions.map(([label, parent, aliases]) => ({
    label, parent, pattern: new RegExp(`\\b(?:${normalize(aliases)})\\b`, "g"),
  }));
}
const garments = dictionary(garmentTypes);
const genderTerms = dictionary(audiences);
const fitTerms = dictionary(fits);
const fabricTerms = dictionary(fabrics);
const parents = new Map(garmentTypes.map(([label, parent]) => [label, parent]));

function lineage(label) {
  const labels = [];
  for (let current = label; current; current = parents.get(current)) labels.push(current);
  return labels;
}

// Prefer the longest phrase at the same position (e.g. “quần áo”, “smart casual”).
function labelsIn(text, terms) {
  const hits = terms.flatMap(({ label, pattern }) =>
    Array.from(text.matchAll(pattern), (match) => ({
      label, start: match.index, end: match.index + match[0].length,
    })));
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  let end = -1;
  const labels = new Set();
  for (const hit of hits) {
    if (hit.start < end) continue;
    labels.add(hit.label);
    end = hit.end;
  }
  return [...labels];
}

function mostSpecific(labels) {
  return labels.filter((label) => !labels.some((other) =>
    other !== label && lineage(other).includes(label)));
}

function garmentLabels(text) {
  const labels = text.split(/\b(?:va|hoac|hay|kem|voi|cung)\b/).flatMap((phrase) => {
    const matches = mostSpecific(labelsIn(phrase, garments));
    // “Áo khoác jeans” and “chân váy jeans” use denim as a fabric.
    if (matches.length > 1 && !/\bquan jeans?\b/.test(phrase)) {
      return matches.filter((label) => label !== "Quần jeans");
    }
    return matches;
  });
  return mostSpecific([...new Set(labels)]);
}

function audienceLabels(text) {
  // These phrases describe a style, a country or a date, not the intended wearer.
  const words = text.replace(/\b(?:nu tinh|nam tinh|viet nam|nam nay|nam ngoai|nam \d{4})\b/g, " ")
    .replace(/\b(?:nam (?:va |lan |hay )?nu|nu (?:va |lan |hay )?nam) (?:deu )?mac (?:duoc|chung)\b/g, "unisex");
  return labelsIn(words, genderTerms);
}

function labeledAudience(text) {
  const labels = audienceLabels(text);
  if (labels.includes("Trẻ em")) return "Trẻ em";
  if (labels.length > 1 || labels.includes("Unisex")) return "Unisex";
  return labels[0];
}

function productAudience(target, title, category) {
  const evidence = [targetLabels[target], labeledAudience(title), labeledAudience(category)].filter(Boolean);
  if (evidence.includes("Trẻ em")) return "Trẻ em";
  return new Set(evidence).size === 1 ? evidence[0] : "";
}

function styleDictionary(products) {
  const known = dictionary(styleGroups.map(([label, aliases]) =>
    [label, null, [label, aliases].filter(Boolean).join("|")]));
  for (const label of new Set(products.flatMap((p) => p.styles))) {
    const key = normalize(label);
    if (key && !known.some(({ pattern }) => new RegExp(`^(?:${pattern.source})$`).test(key))) {
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      known.push(...dictionary([[label, null, escaped]]));
    }
  }
  return known;
}

function readIntent(history, message, styleTerms) {
  const facets = {
    audience: audienceLabels, garment: garmentLabels,
    style: (text) => labelsIn(text, styleTerms), fit: (text) => labelsIn(text, fitTerms),
    fabric: (text) => labelsIn(text, fabricTerms),
  };
  const intent = {};
  let pairs = [];
  for (const key of Object.keys(facets)) intent[key] = { allow: [], deny: [] };
  for (const content of [...history.filter((m) => m.role === "user").map((m) => m.content), message]) {
    const text = normalize(content);
    // A stated recipient takes precedence over the shopper's own gender.
    const recipient = text.match(/\b(?:mua|tang|chon|tim|kiem)(?:\s+\w+){0,8}?\s+cho\s+(.+)/);
    const parts = text.replace(/\b(?:khong biet|khong ro|khong qua(?=\s+\d))\b/g, " ")
      .split(/\s*[,;.!?]\s*|\b(?:nhung|ma(?: la)?|thay vao do|chi lay|chi can|toi muon|minh muon)\b/);
    if (audienceLabels(text).length || garmentLabels(text).length) {
      const paired = text.split(/\b(?:va|hoac|kem|voi|cung)\b/)
        .map((part) => Object.fromEntries(Object.entries(facets).map(([key, extract]) => [key, extract(part)])))
        .filter((part) => part.garment.length);
      pairs = paired.length > 1 && !/\b(?:khong|tru|dung)\b/.test(text) ? paired : [];
    }
    for (const [key, extract] of Object.entries(facets)) {
      const allow = new Set(), deny = new Set();
      for (const part of parts) {
        const [positive, ...negative] = part.split(/\b(?:khong|dung (?:lay|chon|goi y)|tru|loai bo|bo qua)\b/);
        for (const label of extract(positive)) allow.add(label);
        for (const label of negative.flatMap(extract)) deny.add(label);
      }
      if (key === "audience" && allow.size > 1) {
        const request = text.replace(/\b(?:toi|minh|em) (?:la )?(?:nam|nu|con trai|con gai)\b/g, " ");
        const targets = audienceLabels(recipient ? `cho ${recipient[1]}` : request)
          .filter((v) => allow.has(v));
        if (targets.length) {
          allow.clear();
          for (const label of targets) allow.add(label);
        }
      }
      // “Áo nam, không lấy áo nữ” still asks for áo. The wearer is the difference.
      if (key === "garment" && intent.audience.deny.length) {
        for (const label of allow) deny.delete(label);
      }
      const previous = intent[key];
      const additive = /\b(cung duoc|chap nhan them|them ca)\b/.test(text);
      if (key === "garment" && !additive && previous.allow.length && allow.size &&
          ![...allow].some((v) => previous.allow.includes(v))) {
        intent.fabric = { allow: [], deny: [] };
        intent.fit = { allow: [], deny: [] };
      }
      const next = allow.size && !additive ? [...allow] : [...new Set([...previous.allow, ...allow])];
      previous.allow = next.filter((v) => !deny.has(v));
      previous.deny = [...new Set([...previous.deny.filter((v) => !allow.has(v)), ...deny])];
    }
    intent.garment.allow = mostSpecific(intent.garment.allow);
    if (!intent.garment.allow.length && /\b(?:do|thoi trang) (?:cho )?(?:nam|nu|unisex)\b/.test(text)) {
      intent.garment.allow = ["Trang phục"];
    }
  }
  return { intent, pairs };
}

function satisfies(labels, facet) {
  return !facet.deny.some((v) => labels.includes(v)) &&
    (!facet.allow.length || facet.allow.some((v) => labels.includes(v)));
}

function satisfiesAudience(audience, facet) {
  const compatible = audience === "Nam"
    ? ["Nam"]
    : audience === "Nữ"
      ? ["Nữ"]
      : audience === "Unisex"
        ? ["Unisex"]
        : [audience];
  if (facet.allow.length) {
    if (facet.allow.includes("Nam") && (audience === "Nam" || audience === "Unisex")) return true;
    if (facet.allow.includes("Nữ") && (audience === "Nữ" || audience === "Unisex")) return true;
  }
  return !facet.deny.some((v) => compatible.includes(v)) &&
    (!facet.allow.length || facet.allow.some((v) => compatible.includes(v)));
}

// Use catalog results alone only when every meaningful word in the request
// is covered. A color, budget, occasion or styling question still needs advice.
function isPlainLookup(message, styleTerms) {
  const original = normalize(message);
  const remaining = original.split("");
  for (const { pattern } of [...garments, ...genderTerms, ...fitTerms, ...fabricTerms, ...styleTerms]) {
    for (const match of original.matchAll(pattern)) {
      remaining.fill(" ", match.index, match.index + match[0].length);
    }
  }
  const rest = remaining.join("");
  if (rest === original) return false;
  return !rest.replace(/\b(?:di (?:hoc|choi|lam|hen ho|ca phe)|toi|minh|em|muon|can|tim|kiem|mua|xin|xem|mau|giup|cho|goi y|phong cach|kieu|do|co|nao|nhe|voi|a|va|hoac|chi|de|mac)\b/g, "")
    .replace(/[\s.,!?]/g, "");
}

function measurementsIn(message) {
  const text = normalize(message).replace(/(\d),(\d)/g, "$1.$2");
  const cm = text.match(/\b(\d{2,3}(?:\.\d+)?)\s*cm\b/);
  const meters = text.match(/\b([12]?)m(\d{1,2})\b/) || text.match(/\b([12])\.(\d{1,2})\s*m\b/);
  const kg = text.match(/\b(\d{2,3}(?:\.\d+)?)\s*(?:kg|ky|can)\b/);
  const height = cm ? Number(cm[1]) : meters ? Number(meters[1] || 1) * 100 + Number(meters[2].padEnd(2, "0")) : 0;
  const weight = Number(kg?.[1]);
  return {
    ...(height >= 80 && height <= 250 ? { height_cm: height } : {}),
    ...(weight >= 20 && weight <= 300 ? { weight_kg: weight } : {}),
  };
}

function maximumPrice(message) {
  const match = normalize(message).match(/\b(duoi|toi da|khong qua|ngan sach|tro xuong)\s*(?:la |khoang )?(\d+(?:[.,]\d+)*)\s*(k|nghin|ngan|trieu|tr|vnd|d)?\b/);
  if (!match) return null;
  const unit = match[3];
  const value = Number(match[2].replace(/[.,](?=\d{3}(?:\D|$))/g, "").replace(",", "."));
  const multiplier = ["k", "nghin", "ngan"].includes(unit) ? 1000 : ["trieu", "tr"].includes(unit) ? 1000000 : 1;
  return value * multiplier - (match[1] === "duoi" ? 1 : 0);
}

function acceptedOffer(reply) {
  const sentences = reply.split(/[.!?\n]+/).map((s) => s.trim()).filter(Boolean);
  const offer = reply.match(/[^.!?\n]+(?=\?)/g)?.at(-1)?.trim() || sentences.at(-1) || "";
  if (!/\b(muon|goi y|gioi thieu|chon them|xem them|thu|xem mau)\b/.test(normalize(offer))) return "";
  // The preceding recommendation describes the old item. Only the invitation
  // supplies the new item (“thêm áo để phối với quần này”).
  if (/\b(?:hay|hoac)\b/.test(normalize(offer))) return "";
  return offer.split(/\s+(?:để phối|phối với|phối cùng|mặc với|mặc cùng|cho chiếc|cho mẫu)\s/i)[0]
    .replace(/^.*?bạn (?:có )?muốn\s+/i, "").replace(/\s+(?:không|nhé|chứ|khong)\s*$/i, "");
}

function prepareStylistTurn(history, message) {
  let context = [], measurements = {}, otherWearer = false, budget = null;
  let broad = false, accepted = false, query = message;
  for (const entry of [...history, { role: "user", content: message }]) {
    if (entry.role !== "user") { context.push(entry); continue; }
    const raw = normalize(entry.content);
    accepted = /^(?:da |vang )?(?:co|ok(?:ay)?|duoc|dong y|vang|uh|u|ua|da)(?: (?:a|nhe|luon|di|ban|goi y di|cho minh xem))*[.! ]*$/.test(raw);
    const offer = accepted && context.at(-1)?.role === "assistant" ? acceptedOffer(context.at(-1).content) : "";
    query = offer || entry.content;
    // The item after “phối với” may be something the shopper already owns.
    // Keep it in the actual dialogue while retrieving complementary pieces.
    const pairing = normalize(query).split(/\b(?:phoi|mac|ket hop) (?:voi|cung)\b/);
    if (pairing.length === 2) {
      const first = garmentLabels(pairing[0]);
      const second = garmentLabels(pairing[1]);
      const anchor = first.length ? first : second;
      if (anchor.length && /\b(?:gi|the nao|ra sao|nhu nao)\b/.test(first.length ? pairing[1] : pairing[0]) && !(first.length && second.length)) {
        const family = lineage(anchor[0]);
        const complement = family.includes("Quần") || anchor[0] === "Chân váy" ? "áo"
          : family.includes("Áo") ? "quần" : "";
        if (complement) query = `Tìm ${complement} ${audienceLabels(raw).join(" ")}`;
      } else if (first.length && second.length && /\b(?:tim|muon|chon|kiem|nao)\b/.test(pairing[0])) {
        query = `${pairing[0]} ${audienceLabels(raw).join(" ")}`;
      }
    }
    const words = normalize(query);
    const types = garmentLabels(words).filter((v) => v !== "Trang phục");
    const recipient = /\b(?:ban gai|ban trai|cho (?:me|bo|chi gai|anh trai|em gai|em trai|vo|chong|con gai|con trai|ban (?:toi|minh)))\b/.test(raw);
    const own = /\b(?:toi|minh|em) (?:la )?(?:nam|nu)\b|\bcho (?:toi|minh)\b/.test(raw);
    const discovery = !types.length && /\b(?:outfit|phoi do|phoi ca bo|ca set|ca bo|set do|cach (?:an )?mac|mac gi|mac (?:the|nhu) nao|mang nhu nao|chua biet|khong biet|nen mua (?:mon |do)|di hoc|di choi|di lam|di tiec|di hen ho|di bien|di du lich|di ca phe|chup anh)\b/.test(words);
    const freshSearch = /\b(?:bay gio|lan nay|yeu cau moi|muon tim|muon mua|tim giup|tim cho)\b/.test(raw) &&
      !/\b(?:cung phong cach|nhu (?:tren|cu)|tuong tu|them)\b/.test(raw);
    const newBrief = (discovery && (!broad || recipient || own || freshSearch)) || (types.length && freshSearch);
    if (newBrief || recipient || (own && otherWearer)) {
      const old = readIntent(context, "", []).intent;
      const newPerson = recipient || (own && otherWearer) ||
        (audienceLabels(raw).length && !audienceLabels(raw).some((v) => old.audience.allow.includes(v)));
      const retained = [];
      if (!newPerson) {
        if (!audienceLabels(raw).length) retained.push(...old.audience.allow);
        for (const facet of Object.values(old)) {
          retained.push(...facet.deny.map((label) => `không lấy ${label}`));
        }
      } else {
        measurements = {};
        budget = null;
      }
      context = retained.length ? [{ role: "user", content: retained.join(", ") }] : [];
      otherWearer = recipient || (!newPerson && otherWearer);
    }
    if (types.length) broad = false;
    else if (discovery || garmentLabels(words).includes("Trang phục") ||
        /\b(?:tim|mua|goi y) (?:do|thoi trang)\b/.test(words) || (accepted && !context.length)) broad = true;
    Object.assign(measurements, measurementsIn(entry.content));
    budget = maximumPrice(entry.content) ?? budget;
    context.push({ role: "user", content: query });
  }
  const wantsCards = !/^(?:cam on(?: ban)?|thanks|xin chao|chao ban|thoi|khong can(?: nua| dau)?|khong muon xem)[\s.!]*$|\b(?:chi (?:tu van|hoi)|khong (?:can|muon) (?:goi y|san pham|xem them))\b/.test(normalize(message));
  return { history: context.slice(0, -1), query, broad, accepted, wantsCards, measurements, otherWearer, budget };
}

function selectCandidates(products, history, message, turn = prepareStylistTurn(history, message)) {
  const styleTerms = styleDictionary(products);
  const { intent, pairs } = readIntent(turn.history, turn.query, styleTerms);
  const localKeys = ["fit", "fabric"].filter((key) => pairs.some((part) => part[key].length));
  const scored = [], near = [], separates = [], compatibleIds = new Set();
  const strict = [...turn.history.filter((m) => m.role === "user").map((m) => m.content), turn.query]
    .some((text) => /\b(?:bat buoc|dung chinh xac|chi (?:lay|muon|can|tim|chon))\b/.test(normalize(text)));
  const keywords = [...new Set(normalize(turn.query).match(/[a-z0-9]+/g) || [])];
  for (const product of products) {
    const title = normalize(product.name);
    const category = normalize(product.category);
    const primary = garmentLabels(title.split(/\b(?:phoi voi|ket hop voi|mac cung)\b/)[0])[0];
    const categoryType = garmentLabels(category)[0];
    const garment = primary && !lineage(categoryType).includes(primary) ? primary : categoryType;
    const audience = productAudience(product.gender_target, title, category);
    const garmentFamily = lineage(garment);
    const styles = product.styles.flatMap((style) => labelsIn(normalize(style), styleTerms));
    const fit = labelsIn(`${title} ${category}`, fitTerms);
    const fabric = labelsIn(`${title} ${category} ${normalize(product.material)}`, fabricTerms);
    const attributes = { audience: [audience], garment: garmentFamily, style: styles, fit, fabric };
    if ((!audience && (intent.audience.allow.length || intent.audience.deny.length)) ||
        !satisfiesAudience(audience, intent.audience) || (turn.budget !== null && product.price > turn.budget) ||
        Object.entries(attributes).some(([key, labels]) => intent[key].deny.some((v) => labels.includes(v)))) continue;
    compatibleIds.add(product.id);
    if (pairs.length && !pairs.some((pair) => ["garment", "audience", ...localKeys].every((key) =>
      !pair[key].length || pair[key].some((v) => attributes[key].includes(v))))) continue;
    const missing = Object.keys(attributes).filter((key) =>
      !localKeys.includes(key) && (key === "audience"
        ? !satisfiesAudience(audience, intent.audience)
        : !satisfies(attributes[key], intent[key])));
    const words = new Set(normalize([title, category, ...product.styles, product.material].join(" ")).split(" "));
    const score = keywords.filter((word) => words.has(word)).length;
    const role = garmentFamily.includes("Áo khoác") ? "Lớp khoác" : garmentFamily.includes("Áo") ? "Áo"
      : garmentFamily.includes("Quần") || garment === "Chân váy" ? "Món mặc dưới" : garment || product.category;
    const candidate = { ...product, audience, garment: garment || product.category, outfitRole: role };
    if (!missing.length) scored.push({ product: candidate, score });
    else if (!strict && (!missing.includes("garment") || intent.garment.allow.some((wanted) =>
      lineage(wanted).some((parent) => parent !== "Trang phục" && garmentFamily.includes(parent))))) {
      const difference = missing.flatMap((key) => intent[key].allow);
      near.push({ product: { ...candidate, alternativeFor: difference }, score: score - 10 * missing.length });
    } else if (!strict && ["Áo", "Món mặc dưới"].includes(role) && intent.garment.allow.some((v) => lineage(v).includes("Trang phục"))) {
      separates.push({ product: { ...candidate, alternativeFor: missing.flatMap((key) => intent[key].allow), outfitAlternative: true }, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const criteria = Object.values(intent).flatMap(({ allow, deny }) =>
    [...allow, ...deny.map((label) => `Loại trừ ${label.toLowerCase()}`)]);
  const plainLookup = criteria.length > 0 && isPlainLookup(turn.query, styleTerms);
  // A full two-piece alternative can be useful when even the requested family
  // is absent. An unrelated single item cannot substitute for an outfit.
  if (!scored.length && !near.length && new Set(separates.map((entry) => entry.product.outfitRole)).size === 2) {
    near.push(...separates);
  }
  near.sort((a, b) => b.score - a.score);
  return { products: scored.map(({ product }) => product), alternatives: near.map((entry) => entry.product),
    compatibleIds, criteria, plainLookup, turn };
}

module.exports = { selectCandidates, prepareStylistTurn, normalize };
