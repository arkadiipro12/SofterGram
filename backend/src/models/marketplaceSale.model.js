import mongoose from "mongoose";

const marketplaceSaleSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplaceOrder",
      required: true,
      unique: true,
    },
    collectibleUsernameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CollectibleUsername",
      required: true,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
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
      index: true,
    },
    buyerTelegramId: {
      type: String,
      required: true,
    },
    telegramPaymentChargeId: {
      type: String,
      required: true,
      unique: true,
    },
    amountStars: {
      type: Number,
      required: true,
      min: 1,
    },
    soldAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

const MarketplaceSale = mongoose.model("MarketplaceSale", marketplaceSaleSchema);

export default MarketplaceSale;
