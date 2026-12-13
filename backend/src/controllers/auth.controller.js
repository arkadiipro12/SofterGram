import bcrypt from "bcryptjs";
import cloudinary from "../lib/cloudinary.js";
import { generateToken } from "../lib/utils.js";
import User from "../models/user.model.js";

const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;

const normalizeUsername = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const publicUser = (user) => ({
  _id: user._id,
  username: user.username,
  fullName: user.fullName,
  profilePic: user.profilePic,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const signup = async (req, res) => {
  const body = req.body || {};
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const username = normalizeUsername(body.username);
  const password = typeof body.password === "string" ? body.password : "";

  try {
    if (!fullName || !username || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (fullName.length < 2 || fullName.length > 60) {
      return res.status(400).json({ message: "Name must contain 2–60 characters" });
    }
    if (!USERNAME_PATTERN.test(username)) {
      return res.status(400).json({
        message: "Username must be 3–24 characters and contain only letters, numbers, or underscores",
      });
    }
    if (password.length < 6 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ message: "Password must contain at least 6 characters and no more than 72 UTF-8 bytes" });
    }

    const existingUser = await User.findOne({ username }).select("_id");
    if (existingUser) {
      return res.status(409).json({ message: "This username is already taken" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const newUser = await User.create({ fullName, username, password: hashedPassword });

    generateToken(newUser._id, res);
    return res.status(201).json(publicUser(newUser));
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "This username is already taken" });
    }
    console.error("Error in signup controller:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const login = async (req, res) => {
  const body = req.body || {};
  const username = normalizeUsername(body.username);
  const password = typeof body.password === "string" ? body.password : "";

  try {
    if (!username || !password) {
      return res.status(400).json({ message: "Username and password are required" });
    }
    if (!USERNAME_PATTERN.test(username)) {
      return res.status(401).json({ message: "Incorrect username or password" });
    }

    const user = await User.findOne({ username }).select("+password");
    if (!user) {
      return res.status(401).json({ message: "Incorrect username or password" });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(401).json({ message: "Incorrect username or password" });
    }

    generateToken(user._id, res);
    return res.status(200).json(publicUser(user));
  } catch (error) {
    console.error("Error in login controller:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const logout = (_req, res) => {
  const cookieOptions = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV !== "development",
  };

  res.clearCookie("jwt", { ...cookieOptions, path: "/" });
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
  // Refreshes legacy path-scoped JWT cookies into the root-scoped cookie so
  // existing sessions can immediately reach /api/messages and Socket.IO.
  generateToken(req.user._id, res);
  return res.status(200).json(publicUser(req.user));
};
