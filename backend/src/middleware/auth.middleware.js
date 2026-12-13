import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { getSessionCookieName } from "../lib/utils.js";

const ACCOUNT_ID_PATTERN = /^[a-f\d]{24}$/i;

export const protectRoute = async (req, res, next) => {
  try {
    const requestedAccountId = String(req.get("X-SofterGram-Account") || "").trim();
    let cookieName = "jwt";
    let token = req.cookies?.jwt;

    if (requestedAccountId) {
      if (!ACCOUNT_ID_PATTERN.test(requestedAccountId)) {
        return res.status(400).json({ message: "Invalid active account selector" });
      }

      const accountCookieName = getSessionCookieName(requestedAccountId);
      const accountToken = req.cookies?.[accountCookieName];

      if (accountToken) {
        cookieName = accountCookieName;
        token = accountToken;
      }
      // Compatibility: older SofterGram versions used one "jwt" cookie.
      // When a browser still has an old selected-account ID, let that
      // authenticated legacy session migrate instead of returning a dead 401.
    }

    if (!token) {
      return res.status(401).json({ message: "Unauthorized - Please sign in again" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.userId) {
      return res.status(401).json({ message: "Unauthorized - Invalid session" });
    }

    if (
      cookieName !== "jwt" &&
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
    req.sessionCookieName = cookieName === "jwt"
      ? getSessionCookieName(user._id)
      : cookieName;
    return next();
  } catch (error) {
    if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Session expired. Please sign in again." });
    }

    console.error("Error in protectRoute middleware:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
