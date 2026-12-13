import { timingSafeEqual } from "node:crypto";
import MarketplaceOrder from "../models/marketplaceOrder.model.js";
import MarketplaceSale from "../models/marketplaceSale.model.js";
import CollectibleUsername from "../models/collectibleUsername.model.js";
import { telegramApi } from "../lib/telegram.js";
import { setTelegramWebhookReady } from "../lib/telegramWebhookState.js";

function sameSecret(expected, received) {
  if (!expected || !received) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function refundStars(userId, chargeId) {
  return telegramApi("refundStarPayment", {
    user_id: Number(userId),
    telegram_payment_charge_id: chargeId,
  });
}

async function refundOrderPayment(order, userId, chargeId, reason) {
  if (order && order.status !== "sold") {
    order.status = "refund_required";
    order.telegramPaymentChargeId = chargeId;
    order.paymentReceivedAt = new Date();
    order.adminNote = `${reason} Refund required.`;
    await order.save();
  }

  try {
    await refundStars(userId, chargeId);
    if (order && order.status !== "sold") {
      order.status = "refunded";
      order.adminNote = `${reason} Telegram Stars refund completed.`;
      await order.save();
      await CollectibleUsername.updateOne(
        { _id: order.collectibleUsernameId, status: "reserved", reservedBy: order.buyerId },
        { $set: { status: "listed" }, $unset: { reservedBy: 1, reservedAt: 1 } }
      );
    }
  } catch (error) {
    if (order && order.status !== "sold") {
      order.status = "refund_required";
      order.adminNote = `${reason} Automatic refund failed: ${String(error.message || "Telegram API error").slice(0, 300)}`;
      await order.save();
      return false;
    }
    throw error;
  }

  return true;
}

async function handlePreCheckout(query) {
  const order = await MarketplaceOrder.findOne({
    invoicePayload: query.invoice_payload,
    status: "pending_payment",
  });

  let valid = Boolean(
    order &&
    query.currency === "XTR" &&
    Number(query.total_amount) === Number(order.priceStars) &&
    String(query.from?.id) === String(order.telegramUserId)
  );

  if (valid) {
    const listing = await CollectibleUsername.findOne({
      _id: order.collectibleUsernameId,
      status: "reserved",
      reservedBy: order.buyerId,
    }).select("_id");
    valid = Boolean(listing);
  }

  await telegramApi("answerPreCheckoutQuery", {
    pre_checkout_query_id: query.id,
    ok: valid,
    ...(!valid ? {
      error_message: "This SofterGram username reservation has expired. Please return to the marketplace.",
    } : {}),
  });
}

async function handleSuccessfulPayment(message) {
  const payment = message.successful_payment;
  const telegramUserId = String(message.from?.id || "");
  const order = await MarketplaceOrder.findOne({ invoicePayload: payment.invoice_payload });

  if (!order) {
    // A charge with an unknown invoice payload must never be treated as a sale.
    await refundStars(telegramUserId, payment.telegram_payment_charge_id);
    return;
  }

  if (
    payment.currency !== "XTR" ||
    Number(payment.total_amount) !== Number(order.priceStars) ||
    telegramUserId !== String(order.telegramUserId)
  ) {
    await refundOrderPayment(
      order,
      telegramUserId,
      payment.telegram_payment_charge_id,
      "Payment details did not match the invoice."
    );
    return;
  }

  if (
    (order.status === "sold" || order.status === "refunded") &&
    order.telegramPaymentChargeId === payment.telegram_payment_charge_id
  ) {
    return; // Telegram may redeliver the same successful update or refund event.
  }

  if (order.status === "pending_payment") {
    await MarketplaceOrder.updateOne(
      { _id: order._id, status: "pending_payment" },
      {
        $set: {
          status: "processing_payment",
          telegramPaymentChargeId: payment.telegram_payment_charge_id,
          paymentReceivedAt: new Date(),
        },
      }
    );
  }

  const currentOrder = await MarketplaceOrder.findById(order._id);
  if (
    !currentOrder ||
    currentOrder.status !== "processing_payment" ||
    currentOrder.telegramPaymentChargeId !== payment.telegram_payment_charge_id
  ) {
    await refundOrderPayment(
      currentOrder,
      telegramUserId,
      payment.telegram_payment_charge_id,
      "Payment arrived after the order was no longer payable."
    );
    return;
  }

  const listing = await CollectibleUsername.findById(currentOrder.collectibleUsernameId);
  if (!listing) {
    await refundOrderPayment(
      currentOrder,
      telegramUserId,
      payment.telegram_payment_charge_id,
      "Listing disappeared after payment."
    );
    return;
  }

  if (listing.status === "reserved" && String(listing.reservedBy) === String(currentOrder.buyerId)) {
    listing.ownerId = currentOrder.buyerId;
    listing.status = "owned";
    listing.active = false;
    listing.reservedBy = null;
    listing.reservedAt = null;
    await listing.save();
  } else if (
    listing.status !== "owned" ||
    String(listing.ownerId) !== String(currentOrder.buyerId)
  ) {
    await refundOrderPayment(
      currentOrder,
      telegramUserId,
      payment.telegram_payment_charge_id,
      "Reservation was no longer available after payment."
    );
    return;
  }

  await MarketplaceSale.findOneAndUpdate(
    { orderId: currentOrder._id },
    {
      $setOnInsert: {
        orderId: currentOrder._id,
        collectibleUsernameId: listing._id,
        username: listing.username,
        buyerId: currentOrder.buyerId,
        sellerId: currentOrder.sellerId || null,
        buyerTelegramId: telegramUserId,
        telegramPaymentChargeId: payment.telegram_payment_charge_id,
        amountStars: Number(payment.total_amount),
        soldAt: new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  currentOrder.status = "sold";
  currentOrder.resolvedAt = new Date();
  currentOrder.adminNote = "Paid and delivered automatically by Telegram Stars.";
  await currentOrder.save();
}

export const telegramWebhook = async (req, res) => {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const received = req.get("X-Telegram-Bot-Api-Secret-Token");

  if (!secret || !sameSecret(secret, received)) {
    return res.status(401).json({ message: "Invalid Telegram webhook secret" });
  }

  try {
    const update = req.body || {};

    if (update.pre_checkout_query) {
      await handlePreCheckout(update.pre_checkout_query);
    }

    const message = update.message || update.business_message;
    if (message?.successful_payment) {
      await handleSuccessfulPayment(message);
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error("Telegram webhook processing failed:", error);
    return res.status(500).json({ message: "Could not process Telegram payment update" });
  }
};

export async function configureTelegramWebhook() {
  setTelegramWebhookReady(false);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const baseUrl = process.env.PUBLIC_BACKEND_URL;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

  if (!token || !baseUrl || !secret) {
    console.warn(
      "Telegram Stars payments are not fully configured. Set TELEGRAM_BOT_TOKEN, PUBLIC_BACKEND_URL and TELEGRAM_WEBHOOK_SECRET."
    );
    return;
  }

  const webhookUrl = `${baseUrl.replace(/\/$/, "")}/api/telegram/webhook`;
  await telegramApi("setWebhook", {
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ["message", "pre_checkout_query"],
  });
  setTelegramWebhookReady(true);
  console.log("Telegram Stars webhook configured.");
}
