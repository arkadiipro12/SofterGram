let webhookReady = false;

export function setTelegramWebhookReady(value) {
  webhookReady = Boolean(value);
}

export function isTelegramWebhookReady() {
  return webhookReady;
}
