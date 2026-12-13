import mongoose from "mongoose";
import { migrateLegacyUsernames } from "./migrateUsernames.js";
import { ensureAdminAccount } from "./adminBootstrap.js";
import "../models/collectibleUsername.model.js";
import "../models/marketplaceOrder.model.js";
import "../models/marketplaceSale.model.js";
import "../models/marketplaceSettings.model.js";

export const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from the environment");
  }

  const connection = await mongoose.connect(process.env.MONGODB_URI);
  console.log(`MongoDB connected: ${connection.connection.host}`);

  await migrateLegacyUsernames();

  // Listings from the legacy TON display-price version get a neutral
  // one-time Stars price. Admins can edit each listing before selling it.
  await mongoose.connection.collection("collectibleusernames").updateMany(
    { priceStars: { $exists: false } },
    { $set: { priceStars: 100 } }
  );

  await mongoose.connection.collection("collectibleusernames").createIndex(
    { username: 1 },
    { unique: true, name: "username_1" }
  );
  await mongoose.connection.collection("marketplaceorders").createIndex(
    { invoicePayload: 1 },
    { unique: true, sparse: true, name: "marketplace_invoice_payload_1" }
  );
  await mongoose.connection.collection("marketplaceorders").createIndex(
    { telegramPaymentChargeId: 1 },
    { unique: true, sparse: true, name: "telegram_payment_charge_1" }
  );
  await mongoose.connection.collection("marketplacesales").createIndex(
    { orderId: 1 },
    { unique: true, name: "orderId_1" }
  );
  await mongoose.connection.collection("marketplacesales").createIndex(
    { telegramPaymentChargeId: 1 },
    { unique: true, name: "telegramPaymentChargeId_1" }
  );
  await mongoose.connection.collection("marketplacesettings").createIndex(
    { key: 1 },
    { unique: true, name: "key_1" }
  );

  await ensureAdminAccount();
  return connection;
};
