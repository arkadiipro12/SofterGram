import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { getSessionCookieName } from "../lib/utils.js";

const ACCOUNT_ID_PATTERN = /^[a-f\d]{24}$/i;

export const protectRoute = async (req, res, next) => {
  try {
    const requestedAccountId = String(req.get("X-SofterGram-Account") || "").trim();
    let cookieName = "jwt";

    if (requestedAccountId) {
      if (!ACCOUNT_ID_PATTERN.test(requestedAccountId)) {
        return res.status(400).json({ message: "Invalid active account selector" });
      }
      cookieName = getSessionCookieName(requestedAccountId);
    }

    const token = req.cookies?.[cookieName];
    if (!token) {
      return res.status(401).json({ message: "Unauthorized - No session for this account" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.userId) {
      return res.status(401).json({ message: "Unauthorized - Invalid session" });
    }

    if (
      requestedAccountId &&
      String(decoded.userId).toLowerCase() !== requestedAccountId.toLowerCase()
    ) {
      return res.status(401).json({ message: "Session does not match the selected account" });
    }

    const user = await User.findById(decoded.userId).select("-password");
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    req.user = user;
    req.sessionCookieName = cookieName;
    return next();
  } catch (error) {
    if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Session expired. Please sign in again." });
    }

    console.error("Error in protectRoute middleware:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
