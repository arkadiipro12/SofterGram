import bcrypt from "bcryptjs";
import User from "../models/user.model.js";

const MAX_USERNAME_LENGTH = 24;

function usernameFromLegacyEmail(email, userId) {
  const localPart = String(email || "").split("@")[0];
  let candidate = localPart
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, MAX_USERNAME_LENGTH);

  if (candidate.length < 3) {
    candidate = `user_${String(userId).slice(-8)}`.slice(0, MAX_USERNAME_LENGTH);
  }

  return candidate;
}

/**
 * One-time, repeatable migration from the old email-based schema.
 * Older builds stored entered usernames as username@mygram.local.
 */
export async function migrateLegacyUsernames() {
  let indexes = [];

  try {
    indexes = await User.collection.indexes();
  } catch (error) {
    if (error?.code !== 26 && error?.codeName !== "NamespaceNotFound") throw error;
  }

  // Remove obsolete email indexes and any incompatible username index left
  // by an interrupted/previous rollout. The canonical index is recreated below.
  for (const index of indexes) {
    const isLegacyEmailIndex = index.key?.email === 1;
    const isIncompatibleUsernameIndex =
      index.key?.username === 1 &&
      (Object.keys(index.key).length !== 1 ||
        index.unique !== true ||
        index.sparse === true ||
        index.name !== "username_1");

    if (index.name !== "_id_" && (isLegacyEmailIndex || isIncompatibleUsernameIndex)) {
      await User.collection.dropIndex(index.name);
      console.log(`Removed legacy MongoDB index: ${index.name}`);
    }
  }

  const legacyUsers = await User.collection
    .find(
      {
        $or: [
          { username: { $exists: false } },
          { username: null },
          { username: "" },
        ],
      },
      { projection: { _id: 1, email: 1 } }
    )
    .toArray();

  let migrated = 0;

  for (const user of legacyUsers) {
    const base = usernameFromLegacyEmail(user.email, user._id);
    let username = base;
    let suffix = 1;

    while (
      await User.collection.findOne(
        { username, _id: { $ne: user._id } },
        { projection: { _id: 1 } }
      )
    ) {
      const suffixText = `_${suffix++}`;
      username = `${base.slice(0, MAX_USERNAME_LENGTH - suffixText.length)}${suffixText}`;
    }

    await User.collection.updateOne(
      { _id: user._id },
      { $set: { username }, $unset: { email: "" } }
    );
    migrated += 1;
  }

  // Accounts created by the old demo seed stored the sample password as
  // plain text. Upgrade only non-bcrypt values; real account hashes stay intact.
  const passwordUsers = await User.collection
    .find({ password: { $type: "string" } }, { projection: { _id: 1, password: 1 } })
    .toArray();

  let passwordsUpgraded = 0;
  for (const user of passwordUsers) {
    if (/^\$2[aby]\$/.test(user.password)) continue;

    const hashedPassword = await bcrypt.hash(user.password, 12);
    await User.collection.updateOne(
      { _id: user._id, password: user.password },
      { $set: { password: hashedPassword } }
    );
    passwordsUpgraded += 1;
  }

  // Email is no longer part of the account model.
  await User.collection.updateMany(
    { email: { $exists: true } },
    { $unset: { email: "" } }
  );

  await User.collection.createIndex(
    { username: 1 },
    { unique: true, name: "username_1" }
  );

  console.log(
    `Username migration complete: ${migrated} account(s) updated; ${passwordsUpgraded} legacy password(s) upgraded.`
  );
}
