import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";

export const PASSWORD_SCHEME = "sha256-bcrypt-v1";
export const MAX_PASSWORD_BYTES = 1024 * 1024;

function digestPassword(password) {
  return createHash("sha256").update(password, "utf8").digest("hex");
}

export async function hashPassword(password) {
  return bcrypt.hash(digestPassword(password), 12);
}

/**
 * Current hashes use SHA-256 before bcrypt, avoiding bcrypt's 72-byte input
 * truncation. Legacy users are checked against their old direct bcrypt hash
 * and upgraded after their first successful login.
 */
export async function verifyPassword(user, password) {
  if (user.passwordScheme === PASSWORD_SCHEME) {
    return bcrypt.compare(digestPassword(password), user.password);
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return false;

  user.password = await hashPassword(password);
  user.passwordScheme = PASSWORD_SCHEME;
  await user.save();
  return true;
}
