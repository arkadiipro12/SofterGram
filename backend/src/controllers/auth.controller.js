import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import cloudinary from "../lib/cloudinary.js";
import { generateToken } from "../lib/utils.js";
import { hashPassword, verifyPassword, PASSWORD_SCHEME, MAX_PASSWORD_BYTES } from "../lib/password.js";
import User from "../models/user.model.js";
import CollectibleUsername from "../models/collectibleUsername.model.js";
import MarketplaceOrder from "../models/marketplaceOrder.model.js";

const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;

const normalizeUsername = (value) =>
  typeof value === "string" ? value.trim().replace(/^@/, "").toLowerCase() : "";

const publicUser = (user) => ({
  _id: user._id,
  username: user.username,
  fullName: user.fullName,
  profilePic: user.profilePic,
  role: user.role || "user",
  telegramId: user.telegramId || null,
  telegramUsername: user.telegramUsername || "",
  telegramFirstName: user.telegramFirstName || "",
  telegramPhotoUrl: user.telegramPhotoUrl || "",
  telegramLinkedAt: user.telegramLinkedAt || null,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const signup = async (req, res) => {
  const body = req.body || {};
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const username = normalizeUsername(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  const reservedAdminUsername = normalizeUsername(process.env.ADMIN_USERNAME || "softerx");

  try {
    if (!fullName || !username || password.length === 0) {
      return res.status(400).json({ message: "Full name, username and password are required" });
    }
    if (fullName.length < 2 || fullName.length > 60) {
      return res.status(400).json({ message: "Name must contain 2–60 characters" });
    }
    if (!USERNAME_PATTERN.test(username)) {
      return res.status(400).json({
        message: "Username must be 3–24 characters and contain only letters, numbers, or underscores",
      });
    }
    if (username === reservedAdminUsername) {
      return res.status(409).json({ message: "This username is reserved" });
    }
    if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
      return res.status(413).json({ message: "Password is too large" });
    }

    const existingUser = await User.findOne({ username }).select("_id");
    if (existingUser) {
      return res.status(409).json({ message: "This username is already taken" });
    }

    const marketplaceItem = await CollectibleUsername.findOne({ username });
    if (marketplaceItem && marketplaceItem.status !== "listed") {
      return res.status(409).json({
        message: "This additional nickname is owned or reserved and cannot be claimed as a primary username",
      });
    }

    const hashedPassword = await hashPassword(password);
    const newUser = await User.create({
      fullName,
      username,
      password: hashedPassword,
      passwordScheme: PASSWORD_SCHEME,
    });

    // A username claimed as a primary SofterGram account disappears from the
    // marketplace. Pending requests for that catalogue entry are cancelled.
    if (marketplaceItem && marketplaceItem.status === "listed") {
      try {
        await MarketplaceOrder.updateMany(
          {
            collectibleUsernameId: marketplaceItem._id,
            status: { $in: ["pending", "processing"] },
          },
          {
            $set: {
              status: "cancelled",
              adminNote: "Username was claimed as a primary SofterGram account handle.",
            },
          }
        );
        await CollectibleUsername.deleteOne({
          _id: marketplaceItem._id,
          status: "listed",
        });
      } catch (cleanupError) {
        // The public catalogue also filters primary account usernames. Never
        // report signup as failed after the account itself was already created.
        console.error("Could not remove claimed marketplace listing:", cleanupError);
      }
    }

    generateToken(newUser._id, res);
    return res.status(201).json(publicUser(newUser));
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "This username is already taken" });
    }
    if (error?.name === "ValidationError") {
      const message = Object.values(error.errors || {}).map((item) => item.message).join("; ");
      return res.status(400).json({ message: message || "Please check the account details and try again" });
    }
    console.error("Error in signup controller:", error);
    return res.status(500).json({ message: "Account creation failed. Check the backend logs for details." });
  }
};

export const login = async (req, res) => {
  const body = req.body || {};
  const username = normalizeUsername(body.username);
  const password = typeof body.password === "string" ? body.password : "";

  try {
    if (!username || password.length === 0) {
      return res.status(400).json({ message: "Username and password are required" });
    }
    if (!USERNAME_PATTERN.test(username)) {
      return res.status(401).json({ message: "Incorrect username or password" });
    }
    if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
      return res.status(413).json({ message: "Password is too large" });
    }

    const user = await User.findOne({ username }).select("+password +passwordScheme");
    if (!user) {
      return res.status(401).json({ message: "Incorrect username or password" });
    }

    const isPasswordCorrect = await verifyPassword(user, password);
    if (!isPasswordCorrect) {
      return res.status(401).json({ message: "Incorrect username or password" });
    }

    generateToken(user._id, res);
    return res.status(200).json(publicUser(user));
  } catch (error) {
    console.error("Error in login controller:", error);
    return res.status(500).json({ message: "Sign-in failed. Check the backend logs for details." });
  }
};

export const logout = (req, res) => {
  const cookieOptions = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV !== "development",
    path: "/",
  };

  if (req.sessionCookieName) {
    res.clearCookie(req.sessionCookieName, cookieOptions);
  }
  res.clearCookie("jwt", cookieOptions);
  res.clearCookie("jwt", { ...cookieOptions, path: "/api/auth" });
  return res.status(200).json({ message: "Logged out successfully" });
};

export const updateProfile = async (req, res) => {
  try {
    const { profilePic } = req.body || {};

    if (typeof profilePic !== "string" || !profilePic.startsWith("data:image/")) {
      return res.status(400).json({ message: "A valid profile image is required" });
    }
    if (profilePic.length > 7_500_000) {
      return res.status(413).json({ message: "Profile image is too large" });
    }

    const uploadResponse = await cloudinary.uploader.upload(profilePic);
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { profilePic: uploadResponse.secure_url },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json(publicUser(updatedUser));
  } catch (error) {
    console.error("Error in update profile:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const checkAuth = (req, res) => {
  generateToken(req.user._id, res);
  return res.status(200).json(publicUser(req.user));
};

export const linkTelegram = async (req, res) => {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const payload = req.body || {};

  if (!botToken) {
    return res.status(503).json({ message: "Telegram linking is not configured on the server" });
  }

  try {
    const { id, auth_date: authDate, hash } = payload;
    const telegramId = String(id || "");
    const authTimestamp = Number(authDate);
    const receivedHash = typeof hash === "string" ? hash.toLowerCase() : "";

    if (!/^\d+$/.test(telegramId) || !Number.isInteger(authTimestamp) || !/^[a-f0-9]{64}$/.test(receivedHash)) {
      return res.status(400).json({ message: "Invalid Telegram authorization data" });
    }

    const ageSeconds = Math.floor(Date.now() / 1000) - authTimestamp;
    if (ageSeconds < -60 || ageSeconds > 300) {
      return res.status(401).json({ message: "Telegram authorization expired. Please try again." });
    }

    const dataCheckString = Object.keys(payload)
      .filter((key) => key !== "hash" && payload[key] !== undefined && payload[key] !== null)
      .sort()
      .map((key) => `${key}=${String(payload[key])}`)
      .join("\n");

    const secretKey = createHash("sha256").update(botToken).digest();
    const expectedHash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
    const expectedBuffer = Buffer.from(expectedHash, "hex");
    const receivedBuffer = Buffer.from(receivedHash, "hex");

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      return res.status(401).json({ message: "Telegram authorization could not be verified" });
    }

    const linkedElsewhere = await User.findOne({ telegramId }).select("_id");
    if (linkedElsewhere && String(linkedElsewhere._id) !== String(req.user._id)) {
      return res.status(409).json({ message: "This Telegram account is already linked to another SofterGram account" });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          telegramId,
          telegramUsername: typeof payload.username === "string" ? payload.username.slice(0, 64) : "",
          telegramFirstName: typeof payload.first_name === "string" ? payload.first_name.slice(0, 64) : "",
          telegramPhotoUrl: typeof payload.photo_url === "string" ? payload.photo_url.slice(0, 2048) : "",
          telegramLinkedAt: new Date(),
        },
      },
      { new: true, runValidators: true }
    );

    return res.status(200).json(publicUser(updatedUser));
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "This Telegram account is already linked" });
    }
    console.error("Telegram account linking failed:", error);
    return res.status(500).json({ message: "Could not link Telegram account" });
  }
};

export const unlinkTelegram = async (req, res) => {
  try {
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $unset: {
          telegramId: 1,
          telegramUsername: 1,
          telegramFirstName: 1,
          telegramPhotoUrl: 1,
        },
        $set: { telegramLinkedAt: null },
      },
      { new: true }
    );
    return res.status(200).json(publicUser(updatedUser));
  } catch (error) {
    console.error("Telegram account unlinking failed:", error);
    return res.status(500).json({ message: "Could not unlink Telegram account" });
  }
};
