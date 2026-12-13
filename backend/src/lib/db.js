import mongoose from "mongoose";
import { migrateLegacyUsernames } from "./migrateUsernames.js";

export const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from the environment");
  }

  const connection = await mongoose.connect(process.env.MONGODB_URI);
  console.log(`MongoDB connected: ${connection.connection.host}`);

  // Do this before accepting requests so every account has a username.
  await migrateLegacyUsernames();
  return connection;
};
