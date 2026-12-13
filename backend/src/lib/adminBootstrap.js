import bcrypt from "bcryptjs";
import User from "../models/user.model.js";

const normalize = (value) => String(value || "").trim().replace(/^@/, "").toLowerCase();

export async function ensureAdminAccount() {
  const username = normalize(process.env.ADMIN_USERNAME || "sonia");
  const password = process.env.ADMIN_PASSWORD;
  const fullName = String(process.env.ADMIN_DISPLAY_NAME || "Sonia").trim();

  if (!password) {
    console.warn("Admin bootstrap skipped: set ADMIN_PASSWORD in the server environment.");
    return;
  }
  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    throw new Error("ADMIN_USERNAME must contain 3–24 letters, numbers, or underscores.");
  }
  if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("ADMIN_PASSWORD must contain at least 12 characters and no more than 72 UTF-8 bytes.");
  }

  const existing = await User.findOne({ username }).select("+password");
  if (!existing) {
    const hashedPassword = await bcrypt.hash(password, 12);
    await User.create({
      username,
      fullName: fullName || "Sonia",
      password: hashedPassword,
      role: "admin",
    });
    console.log(`Admin account @${username} created from environment configuration.`);
    return;
  }

  if (existing.role === "admin") {
    console.log(`Admin account @${username} is ready.`);
    return;
  }

  const passwordMatches = await bcrypt.compare(password, existing.password);
  if (!passwordMatches) {
    console.error(
      `Admin bootstrap skipped: @${username} already exists as a normal user. Choose another ADMIN_USERNAME or set ADMIN_PASSWORD to that account's current password.`
    );
    return;
  }

  existing.role = "admin";
  await existing.save();
  console.log(`Existing account @${username} promoted to admin after password verification.`);
}
