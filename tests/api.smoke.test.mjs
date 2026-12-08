import assert from "node:assert/strict";
import test from "node:test";

const apiUrl = (process.env.MAY_TEST_API_URL || "http://localhost:5000").replace(
  /\/+$/,
  "",
);

async function postJson(path, body, headers = {}) {
  return fetch(`${apiUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
}

test("Stylist thành viên yêu cầu đăng nhập", async () => {
  const response = await postJson("/api/customer/stylist/chat", {
    message: "Tôi cần trang phục đi làm.",
    consent: true,
  });

  assert.equal(response.status, 401);
});

test("Guest Stylist từ chối tin nhắn rỗng", async () => {
  const response = await postJson("/api/customer/stylist/guest-chat", {
    message: "   ",
    consent: true,
  });

  assert.equal(response.status, 400);
});

test("Guest Stylist yêu cầu consent trước khi gọi AI", async () => {
  const response = await postJson("/api/customer/stylist/guest-chat", {
    message: "Tư vấn giúp tôi trang phục đi làm.",
    consent: false,
  });

  assert.equal(response.status, 400);
});

test("Try-on từ chối payload thiếu ảnh trước khi gọi FASHN", async () => {
  const response = await postJson("/api/try-on", {});

  assert.equal(response.status, 400);
});
