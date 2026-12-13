import User from "../models/user.model.js";
import CollectibleUsername from "../models/collectibleUsername.model.js";
import MarketplaceOrder from "../models/marketplaceOrder.model.js";
import { hashPassword, verifyPassword, PASSWORD_SCHEME, MAX_PASSWORD_BYTES } from "./password.js";

const normalize = (value) => String(value || "").trim().replace(/^@/, "").toLowerCase();

async function removeAdminNameFromMarketplace(username) {
  const listing = await CollectibleUsername.findOne({
    username,
    status: "listed",
  }).select("_id");

  if (!listing) return;

  await MarketplaceOrder.updateMany(
    {
      collectibleUsernameId: listing._id,
      status: { $in: ["pending", "processing"] },
    },
    {
      $set: {
        status: "cancelled",
        adminNote: "Username reserved for the SofterGram administrator account.",
      },
    }
  );

  await CollectibleUsername.deleteOne({ _id: listing._id, status: "listed" });
}

export async function ensureAdminAccount() {
  const username = normalize(process.env.ADMIN_USERNAME || "softerx");
  const password = process.env.ADMIN_PASSWORD;
  const fullName = String(process.env.ADMIN_DISPLAY_NAME || "Sonia").trim();

  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    throw new Error("ADMIN_USERNAME must contain 3–24 letters, numbers, or underscores.");
  }

  // The administrator handle is never offered in the public catalogue,
  // including when the admin password has not yet been configured.
  await removeAdminNameFromMarketplace(username);

  if (typeof password !== "string" || password.length === 0) {
    console.warn(
      `Admin bootstrap skipped: set ADMIN_PASSWORD in the server environment. Reserved admin username: @${username}.`
    );
    return;
  }
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    throw new Error("ADMIN_PASSWORD is too long.");
  }
  if (password.length < 12) {
    console.warn("ADMIN_PASSWORD is short. A unique password of at least 12 characters is recommended.");
  }

  const existing = await User.findOne({ username }).select("+password +passwordScheme");
  if (!existing) {
    const hashedPassword = await hashPassword(password);
    await User.create({
      username,
      fullName: fullName || "Sonia",
      password: hashedPassword,
      passwordScheme: PASSWORD_SCHEME,
      role: "admin",
    });
    console.log(`Admin account @${username} created from private environment configuration.`);
    return;
  }

  if (existing.role === "admin") {
    if (fullName && existing.fullName !== fullName) {
      existing.fullName = fullName;
      await existing.save();
    }
    console.log(`Admin account @${username} is ready.`);
    return;
  }

  const passwordMatches = await verifyPassword(existing, password);
  if (!passwordMatches) {
    console.error(
      `Admin bootstrap skipped: @${username} already exists as a normal user. Choose another ADMIN_USERNAME or set ADMIN_PASSWORD to that account's current password.`
    );
    return;
  }

  existing.role = "admin";
  existing.fullName = fullName || existing.fullName || "Sonia";
  await existing.save();
  console.log(`Existing account @${username} promoted to admin after password verification.`);
}
