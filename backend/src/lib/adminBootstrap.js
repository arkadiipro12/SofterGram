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

/**
 * ADMIN_PASSWORD is a private deployment secret. On every boot it guarantees
 * that the configured admin handle exists, has the admin role, and can be
 * accessed with that secret. This also recovers installations where the
 * handle was previously registered as an ordinary account.
 */
export async function ensureAdminAccount() {
  const username = normalize(process.env.ADMIN_USERNAME || "softerx");
  const password = process.env.ADMIN_PASSWORD;
  const fullName = String(process.env.ADMIN_DISPLAY_NAME || "Sonia").trim();

  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    throw new Error("ADMIN_USERNAME must contain 3–24 letters, numbers, or underscores.");
  }

  await removeAdminNameFromMarketplace(username);

  if (typeof password !== "string" || password.length === 0) {
    console.warn(
      `Admin bootstrap skipped: set ADMIN_PASSWORD in Render Environment. Reserved admin username: @${username}.`
    );
    return;
  }

  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    throw new Error("ADMIN_PASSWORD is too long.");
  }
  if (password.length < 12) {
    console.warn("ADMIN_PASSWORD is shorter than 12 characters. Use a unique, longer secret for public deployments.");
  }

  let user = await User.findOne({ username }).select("+password +passwordScheme");

  if (!user) {
    user = new User({
      username,
      fullName: fullName || "Sonia",
      password: await hashPassword(password),
      passwordScheme: PASSWORD_SCHEME,
      role: "admin",
    });
    await user.save();
    console.log(`Admin account @${username} created and enabled.`);
    return;
  }

  // Check first to avoid expensive re-hashing on every restart when the
  // configured password has not changed.
  const passwordMatches = await verifyPassword(user, password);
  if (!passwordMatches) {
    user.password = await hashPassword(password);
    user.passwordScheme = PASSWORD_SCHEME;
  }

  const roleChanged = user.role !== "admin";
  const nameChanged = Boolean(fullName) && user.fullName !== fullName;

  user.role = "admin";
  if (fullName) user.fullName = fullName;

  if (!passwordMatches || roleChanged || nameChanged || user.isModified()) {
    await user.save();
  }

  console.log(
    `Admin account @${username} is ready; ${roleChanged ? "admin role enabled" : "admin role confirmed"}.`
  );
}
