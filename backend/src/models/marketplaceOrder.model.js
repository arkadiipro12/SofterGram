import mongoose from "mongoose";

const marketplaceOrderSchema = new mongoose.Schema(
  {
    collectibleUsernameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CollectibleUsername",
      required: true,
      index: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // New orders use Telegram Stars (XTR). priceTon is legacy-only.
    priceStars: {
      type: Number,
      min: 1,
      max: 100000000,
      default: undefined,
    },
    priceTon: {
      type: Number,
      min: 0.01,
      default: undefined,
    },
    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "approved",
        "rejected",
        "cancelled",
        "pending_payment",
        "processing_payment",
        "sold",
        "refund_required",
        "refunded",
      ],
      default: "pending_payment",
      index: true,
    },
    invoicePayload: {
      type: String,
      default: undefined,
    },
    invoiceUrl: {
      type: String,
      default: "",
    },
    telegramUserId: {
      type: String,
      default: "",
    },
    telegramPaymentChargeId: {
      type: String,
      default: undefined,
    },
    paymentReceivedAt: {
      type: Date,
      default: null,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    adminNote: {
      type: String,
      default: "",
      maxlength: 500,
    },
  },
  { timestamps: true }
);

marketplaceOrderSchema.index(
  { invoicePayload: 1 },
  { unique: true, sparse: true, name: "marketplace_invoice_payload_1" }
);
marketplaceOrderSchema.index(
  { telegramPaymentChargeId: 1 },
  { unique: true, sparse: true, name: "telegram_payment_charge_1" }
);

const MarketplaceOrder = mongoose.model("MarketplaceOrder", marketplaceOrderSchema);

export default MarketplaceOrder;
