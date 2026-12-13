import mongoose from "mongoose";

const collectibleUsernameSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 24,
      match: /^[a-z0-9_]+$/,
      unique: true,
    },
    description: {
      type: String,
      default: "",
      maxlength: 280,
    },
    priceStars: {
      type: Number,
      required: true,
      min: 1,
      max: 100000000,
      default: 100,
    },
    // Kept temporarily so records created by the former TON-price version
    // remain readable. New marketplace transactions exclusively use Stars.
    priceTon: {
      type: Number,
      min: 0.01,
      max: 1000000,
      default: undefined,
    },
    status: {
      type: String,
      enum: ["listed", "reserved", "owned", "delisted"],
      default: "listed",
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    reservedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reservedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    active: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, autoIndex: false }
);

const CollectibleUsername = mongoose.model(
  "CollectibleUsername",
  collectibleUsernameSchema
);

export default CollectibleUsername;
