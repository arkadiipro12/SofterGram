import mongoose from "mongoose";
import { migrateLegacyUsernames } from "./migrateUsernames.js";
import { ensureAdminAccount } from "./adminBootstrap.js";
import "../models/collectibleUsername.model.js";
import "../models/marketplaceOrder.model.js";

export const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from the environment");
  }

  const connection = await mongoose.connect(process.env.MONGODB_URI);
  console.log(`MongoDB connected: ${connection.connection.host}`);

  await migrateLegacyUsernames();
  await mongoose.connection.collection("collectibleusernames").createIndex(
    { username: 1 },
    { unique: true, name: "username_1" }
  );
  await ensureAdminAccount();

  return connection;
};
