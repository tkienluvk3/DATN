const crypto = require("node:crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/database");

const router = express.Router();
const guestChatAttempts = new Map();

function customerJwtSecret() {
  return process.env.CUSTOMER_JWT_SECRET || process.env.ADMIN_JWT_SECRET;
}

function signCustomerToken(user) {
  const secret = customerJwtSecret();
  if (!secret) return null;
  return jwt.sign({ sub: String(user.id), role: "customer" }, secret, {
    expiresIn: "7d",
  });
}

async function customerAuth(req, res, next) {
  const secret = customerJwtSecret();
  const authorization = req.get("authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";
  if (!secret)
    return res
      .status(503)
      .json({ message: "Máy chủ chưa cấu hình khóa phiên khách hàng." });
  if (!token)
    return res
      .status(401)
      .json({ message: "Vui lòng đăng nhập tài khoản khách hàng." });
  try {
    const payload = jwt.verify(token, secret);
    if (payload.role !== "customer" || !/^\d+$/.test(payload.sub)) {
      return res.status(403).json({ message: "Phiên đăng nhập không hợp lệ." });
    }
    req.customerId = Number(payload.sub);
  } catch {
    return res
      .status(401)
      .json({ message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." });
  }
  try {
    const [[customer]] = await pool.query(
      "SELECT id FROM users WHERE id = ? AND role = 'customer' AND status = 'active' LIMIT 1",
      [req.customerId],
    );
    if (!customer)
      return res.status(401).json({
        message: "Tài khoản không còn hoạt động. Vui lòng đăng nhập lại.",
      });
    return next();
  } catch (error) {
    console.error("Lỗi xác minh phiên khách hàng:", error.message);
    return res.status(500).json({ message: "Không thể xác minh tài khoản." });
  }
}

function normalizedEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validateEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function issueLogin(res, user) {
  const token = signCustomerToken(user);
  if (!token)
    return res
      .status(503)
      .json({ message: "Máy chủ chưa cấu hình khóa phiên khách hàng." });
  return res.json({
    token,
    customer: { id: user.id, name: user.full_name, email: user.email },
  });
}

router.post("/register", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = normalizedEmail(req.body?.email);
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";
  const passwordBytes = Buffer.byteLength(password, "utf8");
  if (!name || name.length > 150)
    return res.status(400).json({ message: "Tên phải có từ 1 đến 150 ký tự." });
  if (!validateEmail(email))
    return res.status(400).json({ message: "Email không hợp lệ." });
  if (passwordBytes < 8 || passwordBytes > 72) {
    return res
      .status(400)
      .json({ message: "Mật khẩu phải dài từ 8 đến 72 byte UTF-8." });
  }
  if (!customerJwtSecret())
    return res
      .status(503)
      .json({ message: "Máy chủ chưa cấu hình khóa phiên khách hàng." });

  try {
    const [existing] = await pool.query(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    if (existing.length)
      return res.status(409).json({ message: "Email này đã được sử dụng." });
    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      "INSERT INTO users (full_name, email, password_hash, role, status) VALUES (?, ?, ?, 'customer', 'active')",
      [name, email, passwordHash],
    );
    return issueLogin(res, { id: result.insertId, full_name: name, email });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY")
      return res.status(409).json({ message: "Email này đã được sử dụng." });
    console.error("Lỗi tạo tài khoản khách hàng:", error.message);
    return res.status(500).json({ message: "Không thể tạo tài khoản." });
  }
});

router.post("/login", async (req, res) => {
  const email = normalizedEmail(req.body?.email);
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";
  if (!validateEmail(email) || !password)
    return res
      .status(400)
      .json({ message: "Vui lòng nhập email và mật khẩu hợp lệ." });

  try {
    const [users] = await pool.query(
      "SELECT id, full_name, email, password_hash FROM users WHERE email = ? AND role = 'customer' AND status = 'active' LIMIT 1",
      [email],
    );
    if (
      !users.length ||
      !users[0].password_hash ||
      !(await bcrypt.compare(password, users[0].password_hash))
    ) {
      return res
        .status(401)
        .json({ message: "Email hoặc mật khẩu không đúng." });
    }
    return issueLogin(res, users[0]);
  } catch (error) {
    console.error("Lỗi đăng nhập khách hàng:", error.message);
    return res.status(500).json({ message: "Không thể đăng nhập." });
  }
});

router.post("/google", async (req, res) => {
  const credential =
    typeof req.body?.credential === "string" ? req.body.credential : "";
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId)
    return res
      .status(503)
      .json({ message: "Máy chủ chưa cấu hình đăng nhập Google." });
  if (!customerJwtSecret())
    return res
      .status(503)
      .json({ message: "Máy chủ chưa cấu hình khóa phiên khách hàng." });
  if (!credential || credential.length > 10000)
    return res
      .status(400)
      .json({ message: "Thông tin đăng nhập Google không hợp lệ." });

  try {
    const response = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      {
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok)
      return res
        .status(401)
        .json({ message: "Không xác minh được tài khoản Google." });
    const identity = await response.json();
    if (
      identity.aud !== clientId ||
      !["accounts.google.com", "https://accounts.google.com"].includes(
        identity.iss,
      ) ||
      identity.email_verified !== "true" ||
      !identity.sub ||
      !validateEmail(normalizedEmail(identity.email))
    ) {
      return res
        .status(401)
        .json({ message: "Tài khoản Google chưa được xác minh." });
    }

    const email = normalizedEmail(identity.email);
    const connection = await pool.getConnection();
    let user;
    try {
      await connection.beginTransaction();
      const [[linked]] = await connection.query(
        `SELECT u.id, u.full_name, u.email, u.role, u.status
                 FROM customer_google_accounts g JOIN users u ON u.id = g.user_id
                 WHERE g.google_sub = ? LIMIT 1`,
        [identity.sub],
      );
      if (linked) {
        if (linked.role !== "customer" || linked.status !== "active") {
          await connection.rollback();
          return res
            .status(403)
            .json({ message: "Tài khoản này không thể đăng nhập cửa hàng." });
        }
        user = linked;
      } else {
        const [[existing]] = await connection.query(
          "SELECT id, full_name, email, role, status FROM users WHERE email = ? LIMIT 1",
          [email],
        );
        if (existing) {
          await connection.rollback();
          return res
            .status(409)
            .json({ message: "Email đã thuộc về một tài khoản khác." });
        }
        const randomPassword = crypto.randomBytes(32).toString("hex");
        const passwordHash = await bcrypt.hash(randomPassword, 12);
        const googleName =
          typeof identity.name === "string"
            ? identity.name.trim().slice(0, 150)
            : "";
        const [result] = await connection.query(
          "INSERT INTO users (full_name, email, password_hash, role, status) VALUES (?, ?, ?, 'customer', 'active')",
          [googleName || email.split("@")[0], email, passwordHash],
        );
        user = {
          id: result.insertId,
          full_name: googleName || email.split("@")[0],
          email,
          role: "customer",
          status: "active",
        };
        await connection.query(
          "INSERT INTO customer_google_accounts (user_id, google_sub) VALUES (?, ?)",
          [user.id, identity.sub],
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    return issueLogin(res, user);
  } catch (error) {
    console.error("Lỗi đăng nhập Google khách hàng:", error.message);
    return res
      .status(502)
      .json({ message: "Không thể xác minh đăng nhập Google lúc này." });
  }
});

router.get("/me", customerAuth, async (req, res) => {
  try {
    const [[customer]] = await pool.query(
      `SELECT u.id, u.full_name AS name, u.email, u.phone,
              cp.height_cm, cp.weight_kg
       FROM users u
       LEFT JOIN customer_profiles cp ON cp.user_id = u.id
       WHERE u.id = ? AND u.role = 'customer' AND u.status = 'active'
       LIMIT 1`,
      [req.customerId],
    );
    if (!customer)
      return res.status(404).json({ message: "Không tìm thấy tài khoản." });
    res.json(customer);
  } catch (error) {
    console.error("Lỗi tải tài khoản khách hàng:", error.message);
    res.status(500).json({ message: "Không thể tải tài khoản." });
  }
});

router.put("/profile", customerAuth, async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const height = req.body?.height_cm === "" || req.body?.height_cm == null
    ? null
    : Number(req.body.height_cm);
  const weight = req.body?.weight_kg === "" || req.body?.weight_kg == null
    ? null
    : Number(req.body.weight_kg);

  if (!name || name.length > 150) {
    return res.status(400).json({ message: "Tên phải có từ 1 đến 150 ký tự." });
  }
  if (phone.length > 30) {
    return res.status(400).json({ message: "Số điện thoại không được quá 30 ký tự." });
  }
  if (height !== null && (!Number.isFinite(height) || height < 80 || height > 250)) {
    return res.status(400).json({ message: "Chiều cao phải từ 80 đến 250 cm hoặc để trống." });
  }
  if (weight !== null && (!Number.isFinite(weight) || weight < 20 || weight > 300)) {
    return res.status(400).json({ message: "Cân nặng phải từ 20 đến 300 kg hoặc để trống." });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    await connection.query(
      "UPDATE users SET full_name = ?, phone = ? WHERE id = ? AND role = 'customer'",
      [name, phone || null, req.customerId],
    );
    await connection.query(
      `INSERT INTO customer_profiles (user_id, height_cm, weight_kg)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE height_cm = VALUES(height_cm), weight_kg = VALUES(weight_kg)`,
      [req.customerId, height, weight],
    );
    await connection.commit();
    res.json({ message: "Đã cập nhật thông tin tài khoản." });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Lỗi cập nhật hồ sơ khách hàng:", error.message);
    res.status(500).json({ message: "Không thể cập nhật hồ sơ." });
  } finally {
    connection?.release();
  }
});

router.get("/orders", customerAuth, async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT id, order_code, total_amount, order_status, created_at
       FROM orders
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 50`,
      [req.customerId],
    );
    res.json(orders);
  } catch (error) {
    console.error("Lỗi tải đơn hàng khách hàng:", error.message);
    res.status(500).json({ message: "Không thể tải đơn hàng." });
  }
});

router.get("/stylist/conversations/latest", customerAuth, async (req, res) => {
  try {
    const [[conversation]] = await pool.query(
      "SELECT id FROM stylist_conversations WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT 1",
      [req.customerId],
    );
    if (!conversation) return res.json({ conversation_id: null, messages: [] });
    const [messages] = await pool.query(
      `SELECT role, content, created_at FROM stylist_messages
             WHERE conversation_id = ? AND user_id = ? ORDER BY id`,
      [conversation.id, req.customerId],
    );
    res.json({ conversation_id: conversation.id, messages });
  } catch (error) {
    console.error("Lỗi tải hội thoại Stylist:", error.message);
    res.status(500).json({ message: "Không thể tải hội thoại." });
  }
});

router.get("/stylist/conversations", customerAuth, async (req, res) => {
  try {
    const [conversations] = await pool.query(
      `SELECT c.id, c.created_at, c.updated_at,
              (SELECT m.content FROM stylist_messages m
               WHERE m.conversation_id = c.id AND m.user_id = c.user_id
               ORDER BY m.id DESC LIMIT 1) AS preview
       FROM stylist_conversations c
       WHERE c.user_id = ?
       ORDER BY c.updated_at DESC, c.id DESC
       LIMIT 50`,
      [req.customerId],
    );
    res.json(conversations);
  } catch (error) {
    console.error("Lỗi tải lịch sử Stylist:", error.message);
    res.status(500).json({ message: "Không thể tải lịch sử tư vấn." });
  }
});

router.get("/stylist/conversations/:id", customerAuth, async (req, res) => {
  const conversationId = Number(req.params.id);
  if (!Number.isSafeInteger(conversationId) || conversationId < 1) {
    return res.status(400).json({ message: "Mã hội thoại không hợp lệ." });
  }
  try {
    const [[conversation]] = await pool.query(
      "SELECT id FROM stylist_conversations WHERE id = ? AND user_id = ? LIMIT 1",
      [conversationId, req.customerId],
    );
    if (!conversation) {
      return res.status(404).json({ message: "Không tìm thấy hội thoại." });
    }
    const [messages] = await pool.query(
      `SELECT role, content, created_at FROM stylist_messages
       WHERE conversation_id = ? AND user_id = ? ORDER BY id`,
      [conversationId, req.customerId],
    );
    res.json({ conversation_id: conversationId, messages });
  } catch (error) {
    console.error("Lỗi tải hội thoại Stylist:", error.message);
    res.status(500).json({ message: "Không thể tải hội thoại." });
  }
});

router.post("/stylist/chat", customerAuth, async (req, res) => {
  const message =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";
  const conversationId =
    req.body?.conversation_id == null ? null : Number(req.body.conversation_id);
  const consent = req.body?.consent === true;
  if (!message || message.length > 2000)
    return res
      .status(400)
      .json({ message: "Tin nhắn phải có từ 1 đến 2.000 ký tự." });
  if (
    conversationId !== null &&
    (!Number.isSafeInteger(conversationId) || conversationId < 1)
  ) {
    return res.status(400).json({ message: "Mã hội thoại không hợp lệ." });
  }
  if (!consent)
    return res.status(400).json({
      message: "Vui lòng đồng ý gửi nội dung trò chuyện cho AI để tiếp tục.",
    });

  try {
    const [[settings]] = await pool.query(
      "SELECT provider, model, enabled, system_prompt FROM ai_recommendation_settings WHERE id = 1",
    );
    if (!settings) {
      return res.status(503).json({
        message:
          "Chưa có cấu hình Stylist AI. Hãy chạy migration backend rồi cấu hình AI trong trang quản trị.",
      });
    }
    if (!["openai", "gemini"].includes(settings.provider)) {
      return res.status(503).json({
        message:
          "Nhà cung cấp AI chưa được hỗ trợ. Hãy kiểm tra cấu hình trong trang quản trị.",
      });
    }
    const apiKeyName =
      settings.provider === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY";
    const apiKey = process.env[apiKeyName];
    if (!apiKey)
      return res.status(503).json({
        message: `Backend chưa có ${apiKeyName}. Hãy cấu hình khóa API trong môi trường backend rồi khởi động lại server.`,
      });
    if (!settings.enabled) {
      return res.status(503).json({
        message:
          "Stylist AI đang tắt. Hãy bật “Bật tư vấn bằng AI” trong trang quản trị và lưu cấu hình.",
      });
    }

    let previousMessages = [];
    if (conversationId !== null) {
      const [[conversation]] = await pool.query(
        "SELECT id FROM stylist_conversations WHERE id = ? AND user_id = ? LIMIT 1",
        [conversationId, req.customerId],
      );
      if (!conversation)
        return res.status(404).json({ message: "Không tìm thấy hội thoại." });
      const [rows] = await pool.query(
        `SELECT role, content FROM stylist_messages
                 WHERE conversation_id = ? AND user_id = ? ORDER BY id DESC LIMIT 20`,
        [conversationId, req.customerId],
      );
      previousMessages = rows.reverse();
    }

    const [catalog] = await pool.query(`
            SELECT p.slug AS id, p.name, p.description, p.base_price, p.sale_price,
                c.name AS category, b.name AS brand,
                (SELECT image_url FROM product_images
                    WHERE product_id = p.id
                    ORDER BY is_primary DESC, sort_order, id LIMIT 1) AS image
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN brands b ON b.id = p.brand_id
            WHERE p.status = 'active'
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT 100
        `);
    const productList = catalog.map((product) => ({
      id: product.id,
      name: product.name,
      description:
        typeof product.description === "string"
          ? product.description.slice(0, 600)
          : "",
      category: product.category || "Chưa phân loại",
      price: Number(product.sale_price ?? product.base_price),
      oldPrice: product.sale_price == null ? null : Number(product.base_price),
      image: product.image,
      tone: "sand",
      style: "",
      partner: product.brand || "MÂY",
      affiliateUrl: null,
    }));
    const preferences =
      req.body?.preferences && typeof req.body.preferences === "object"
        ? req.body.preferences
        : {};
    const occasion =
      typeof preferences.occasion === "string"
        ? preferences.occasion.slice(0, 80)
        : "";
    const style =
      typeof preferences.style === "string"
        ? preferences.style.slice(0, 80)
        : "";
    const budget = Number(preferences.budget);
    const heightCm = Number(preferences.height_cm);
    const weightKg = Number(preferences.weight_kg);
    const preferenceContext = [
      occasion ? `Dịp mặc khách chọn: ${occasion}.` : "",
      style ? `Phong cách khách chọn: ${style}.` : "",
      Number.isFinite(budget) && budget >= 0
        ? `Ngân sách tối đa: ${budget} VND.`
        : "",
      Number.isFinite(heightCm) && heightCm >= 80 && heightCm <= 250
        ? `Chiều cao khách tự nguyện chia sẻ: ${heightCm} cm.`
        : "",
      Number.isFinite(weightKg) && weightKg >= 20 && weightKg <= 300
        ? `Cân nặng khách tự nguyện chia sẻ: ${weightKg} kg.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    const systemPrompt = `${settings.system_prompt}\n\nBạn là Stylist AI của cửa hàng MÂY. Hãy tư vấn tiếng Việt, hỏi từng câu ngắn để biết dịp mặc, phong cách, ngân sách và nếu khách tự nguyện thì chiều cao/cân nặng. Không yêu cầu số đo cơ thể và luôn cho phép bỏ qua. Chỉ đề xuất sản phẩm trong danh mục JSON bên dưới; trường product_ids chỉ được gồm id có thật. Không có sản phẩm phù hợp thì trả mảng rỗng. Trả lời đúng JSON với cấu trúc {"reply":"lời nhắn ngắn","product_ids":["slug"]}.\n\nDanh mục đang bán:\n${JSON.stringify(productList)}`;
    const providerLabel = settings.provider === "gemini" ? "Gemini" : "OpenAI";
    const requestTimeoutMs = settings.provider === "gemini" ? 60000 : 30000;
    let aiResponse;
    try {
    if (settings.provider === "gemini") {
      aiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: [systemPrompt, preferenceContext]
                    .filter(Boolean)
                    .join("\n\n"),
                },
              ],
            },
            contents: [
              ...previousMessages.map((entry) => ({
                role: entry.role === "assistant" ? "model" : "user",
                parts: [{ text: entry.content }],
              })),
              { role: "user", parts: [{ text: message }] },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              maxOutputTokens: 600,
            },
          }),
          signal: AbortSignal.timeout(requestTimeoutMs),
        },
      );
    } else {
      aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: settings.model,
          messages: [
            { role: "system", content: systemPrompt },
            ...(preferenceContext
              ? [{ role: "system", content: preferenceContext }]
              : []),
            ...previousMessages,
            { role: "user", content: message },
          ],
          response_format: { type: "json_object" },
          max_tokens: 600,
        }),
        signal: AbortSignal.timeout(requestTimeoutMs),
      });
    }
    } catch (error) {
      if (error.name === "TimeoutError" || error.name === "AbortError") {
        console.error(`${providerLabel} Stylist request timed out.`);
        return res.status(504).json({
          message:
            `${providerLabel} phản hồi quá thời gian chờ ${requestTimeoutMs / 1000} giây. Vui lòng thử lại; nếu vẫn xảy ra, hãy kiểm tra kết nối backend và trạng thái dịch vụ ${providerLabel}.`,
        });
      }
      throw error;
    }
    let result;
    try {
      result = await aiResponse.json();
    } catch {
      console.error(
        `${providerLabel} Stylist trả phản hồi không phải JSON:`,
        aiResponse.status,
      );
      return res.status(502).json({
        message: `${providerLabel} trả phản hồi không đọc được. Hãy kiểm tra kết nối backend hoặc thử lại sau.`,
      });
    }
    if (!aiResponse.ok) {
      const providerError = result.error || {};
      const errorCode = String(providerError.code || providerError.type || "");
      console.error(
        `${providerLabel} Stylist trả lỗi:`,
        JSON.stringify({
          status: aiResponse.status,
          code: errorCode,
          message: providerError.message || "Không có thông tin lỗi",
        }),
      );

      let message = `${providerLabel} từ chối yêu cầu. Hãy kiểm tra log backend để biết chi tiết.`;
      if (aiResponse.status === 401 || aiResponse.status === 403) {
        message = `${providerLabel} không chấp nhận API key. Hãy kiểm tra ${apiKeyName} trong backend rồi khởi động lại server.`;
      } else if (aiResponse.status === 429) {
        message = `${providerLabel} đang giới hạn số yêu cầu hoặc đã hết hạn mức API. Vui lòng kiểm tra hạn mức tài khoản và thử lại sau.`;
      } else if (aiResponse.status === 404) {
        message = `${providerLabel} không tìm thấy model “${settings.model}” hoặc tài khoản chưa được cấp quyền dùng model này. Hãy kiểm tra tên model trong trang quản trị.`;
      } else if (aiResponse.status >= 500) {
        message = `Dịch vụ ${providerLabel} đang gặp sự cố. Vui lòng thử lại sau.`;
      } else if (aiResponse.status === 400) {
        message = `${providerLabel} từ chối cấu hình yêu cầu (mã: ${errorCode || "bad_request"}). Hãy kiểm tra tên model trong trang quản trị và log backend.`;
      }
      return res.status(502).json({ message });
    }
    const content =
      settings.provider === "gemini"
        ? result.candidates?.[0]?.content?.parts
            ?.map((part) => part.text || "")
            .join("")
        : result.choices?.[0]?.message?.content;
    let answer;
    try {
      answer = JSON.parse(content);
    } catch {
      console.error(
        `${providerLabel} Stylist trả về nội dung JSON không hợp lệ.`,
      );
      return res.status(502).json({
        message: "Phản hồi Stylist AI không hợp lệ. Vui lòng thử lại.",
      });
    }
    if (
      typeof answer.reply !== "string" ||
      !Array.isArray(answer.product_ids)
    ) {
      return res
        .status(502)
        .json({ message: "Phản hồi Stylist AI không đúng định dạng." });
    }
    const validIds = new Set(productList.map((product) => product.id));
    const recommendedIds = [
      ...new Set(
        answer.product_ids.filter(
          (id) => typeof id === "string" && validIds.has(id),
        ),
      ),
    ];
    const recommendedProducts = productList.filter((product) =>
      recommendedIds.includes(product.id),
    );

    const connection = await pool.getConnection();
    let activeConversationId = conversationId;
    try {
      await connection.beginTransaction();
      if (activeConversationId === null) {
        const [created] = await connection.query(
          "INSERT INTO stylist_conversations (user_id, consent_at) VALUES (?, CURRENT_TIMESTAMP)",
          [req.customerId],
        );
        activeConversationId = created.insertId;
      }
      await connection.query(
        "INSERT INTO stylist_messages (conversation_id, user_id, role, content) VALUES (?, ?, ?, ?), (?, ?, ?, ?)",
        [
          activeConversationId,
          req.customerId,
          "user",
          message,
          activeConversationId,
          req.customerId,
          "assistant",
          answer.reply,
        ],
      );
      await connection.query(
        "UPDATE stylist_conversations SET updated_at = CURRENT_TIMESTAMP, consent_at = COALESCE(consent_at, CURRENT_TIMESTAMP) WHERE id = ?",
        [activeConversationId],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    res.json({
      conversation_id: activeConversationId,
      reply: answer.reply,
      products: recommendedProducts,
    });
  } catch (error) {
    console.error("Lỗi Stylist AI khách hàng:", error.message);
    res.status(500).json({ message: "Không thể xử lý hội thoại Stylist." });
  }
});

router.post("/stylist/guest-chat", async (req, res) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message || message.length > 500) {
    return res.status(400).json({ message: "Tin nhắn phải có từ 1 đến 500 ký tự." });
  }
  if (req.body?.consent !== true) {
    return res.status(400).json({ message: "Vui lòng đồng ý gửi tin nhắn cho AI để được tư vấn." });
  }
  const history = Array.isArray(req.body?.history)
    ? req.body.history
        .filter((entry) => (
          entry &&
          ["user", "assistant"].includes(entry.role) &&
          typeof entry.content === "string"
        ))
        .slice(-8)
        .map((entry) => ({ role: entry.role, content: entry.content.slice(0, 500) }))
    : [];

  const now = Date.now();
  const clientKey = req.ip || req.socket.remoteAddress || "unknown";
  const recentAttempts = (guestChatAttempts.get(clientKey) || []).filter(
    (timestamp) => now - timestamp < 10 * 60 * 1000,
  );
  if (recentAttempts.length >= 8) {
    return res.status(429).json({ message: "Bạn đã gửi nhiều tin nhắn trong thời gian ngắn. Vui lòng thử lại sau ít phút." });
  }
  recentAttempts.push(now);
  guestChatAttempts.set(clientKey, recentAttempts);
  if (guestChatAttempts.size > 1000) {
    for (const [key, timestamps] of guestChatAttempts) {
      if (!timestamps.some((timestamp) => now - timestamp < 10 * 60 * 1000)) {
        guestChatAttempts.delete(key);
      }
    }
  }

  try {
    const [[settings]] = await pool.query(
      "SELECT provider, model, enabled, system_prompt FROM ai_recommendation_settings WHERE id = 1",
    );
    if (!settings || !settings.enabled) {
      return res.status(503).json({ message: "Stylist AI hiện chưa được bật. Vui lòng thử lại sau." });
    }
    if (!["gemini", "openai"].includes(settings.provider)) {
      return res.status(503).json({ message: "Nhà cung cấp AI chưa được hỗ trợ." });
    }
    const apiKeyName = settings.provider === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY";
    const apiKey = process.env[apiKeyName];
    if (!apiKey) {
      return res.status(503).json({ message: `Backend chưa cấu hình ${apiKeyName}.` });
    }

    const [catalog] = await pool.query(`
      SELECT p.slug AS id, p.name, p.description, p.base_price, p.sale_price,
          c.name AS category, b.name AS brand,
          (SELECT image_url FROM product_images
              WHERE product_id = p.id
              ORDER BY is_primary DESC, sort_order, id LIMIT 1) AS image
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN brands b ON b.id = p.brand_id
      WHERE p.status = 'active'
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT 30
    `);
    const productList = catalog.map((product) => ({
      id: product.id,
      name: product.name,
      description: typeof product.description === "string" ? product.description.slice(0, 300) : "",
      category: product.category || "Chưa phân loại",
      price: Number(product.sale_price ?? product.base_price),
      image: product.image,
      partner: product.brand || "MÂY",
    }));
    const systemPrompt = `${settings.system_prompt}\n\nBạn là trợ lý tư vấn nhanh của cửa hàng MÂY. Trả lời tiếng Việt ngắn gọn, chỉ tư vấn theo sản phẩm trong danh mục. Không bịa giá hoặc thông tin sản phẩm. Trả về đúng JSON {"reply":"lời tư vấn","product_ids":["slug"]}; product_ids chỉ chứa slug có thật và tối đa 3 sản phẩm.\n\nDanh mục:\n${JSON.stringify(productList)}`;
    const providerLabel = settings.provider === "gemini" ? "Gemini" : "OpenAI";
    const timeoutMs = 45000;
    let response;
    try {
      if (settings.provider === "gemini") {
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.model)}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [
                ...history.map((entry) => ({
                  role: entry.role === "assistant" ? "model" : "user",
                  parts: [{ text: entry.content }],
                })),
                { role: "user", parts: [{ text: message }] },
              ],
              generationConfig: { responseMimeType: "application/json", maxOutputTokens: 400 },
            }),
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
      } else {
        response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: settings.model,
            messages: [
              { role: "system", content: systemPrompt },
              ...history,
              { role: "user", content: message },
            ],
            response_format: { type: "json_object" },
            max_tokens: 400,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      }
    } catch (error) {
      if (error.name === "TimeoutError" || error.name === "AbortError") {
        return res.status(504).json({ message: `${providerLabel} phản hồi quá thời gian chờ. Vui lòng thử lại.` });
      }
      throw error;
    }

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const error = result?.error || {};
      console.error(`${providerLabel} guest Stylist request failed:`, response.status, error.status || error.code || "unknown");
      return res.status(response.status === 429 ? 429 : 502).json({
        message: response.status === 429
          ? `${providerLabel} đang giới hạn yêu cầu. Vui lòng thử lại sau.`
          : `${providerLabel} hiện không thể xử lý yêu cầu. Vui lòng thử lại sau.`,
      });
    }
    const content = settings.provider === "gemini"
      ? result?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("")
      : result?.choices?.[0]?.message?.content;
    let answer;
    try {
      answer = JSON.parse(content);
    } catch {
      console.error(`${providerLabel} guest Stylist returned invalid JSON.`);
      return res.status(502).json({ message: "Stylist AI trả về nội dung chưa đúng định dạng. Vui lòng thử lại." });
    }
    if (typeof answer.reply !== "string" || !Array.isArray(answer.product_ids)) {
      return res.status(502).json({ message: "Stylist AI trả về nội dung chưa đúng định dạng. Vui lòng thử lại." });
    }
    const recommendedIds = new Set(
      answer.product_ids
        .filter((id) => typeof id === "string" && productList.some((product) => product.id === id))
        .slice(0, 3),
    );
    return res.json({
      reply: answer.reply,
      products: productList.filter((product) => recommendedIds.has(product.id)),
      saved: false,
    });
  } catch (error) {
    console.error("Lỗi Stylist nhanh khách:", error.message);
    return res.status(500).json({ message: "Không thể xử lý tin nhắn lúc này." });
  }
});

module.exports = router;
