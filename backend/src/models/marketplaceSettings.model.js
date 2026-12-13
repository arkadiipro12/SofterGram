import mongoose from "mongoose";

const marketplaceSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: "main",
    },
    defaultPriceStars: {
      type: Number,
      min: 1,
      max: 100000000,
      default: 100,
    },
  },
  { timestamps: true }
);

const MarketplaceSettings = mongoose.model("MarketplaceSettings", marketplaceSettingsSchema);

export default MarketplaceSettings;
