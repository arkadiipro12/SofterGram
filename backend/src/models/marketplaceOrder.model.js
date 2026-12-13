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
    priceTon: {
      type: Number,
      required: true,
      min: 0.01,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "approved", "rejected", "cancelled"],
      default: "pending",
      index: true,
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

const MarketplaceOrder = mongoose.model("MarketplaceOrder", marketplaceOrderSchema);

export default MarketplaceOrder;
