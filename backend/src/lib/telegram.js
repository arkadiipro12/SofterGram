import { timingSafeEqual } from "node:crypto";

export async function telegramApi(method, payload) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    const error = new Error("Telegram bot is not configured. Set TELEGRAM_BOT_TOKEN.");
    error.code = "TELEGRAM_NOT_CONFIGURED";
    throw error;
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) {
    const error = new Error(result?.description || `Telegram API request failed: ${method}`);
    error.code = result?.error_code || response.status;
    throw error;
  }

  return result.result;
}

export function safeSecretEquals(expected, received) {
  if (typeof expected !== "string" || typeof received !== "string" || !expected || !received) {
    return false;
  }
  const left = Buffer.from(expected);
  const right = Buffer.from(received);
  return left.length === right.length && timingSafeEqual(left, right);
}
