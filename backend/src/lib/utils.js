import jwt from "jsonwebtoken";

export const getSessionCookieName = (userId) => `sg_session_${String(userId)}`;

export const generateToken = (userId, res) => {
  const token = jwt.sign({ userId: String(userId) }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });

  const cookieOptions = {
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV !== "development",
    path: "/",
  };

  // Every SofterGram account receives its own cookie. Switching accounts
  // changes the selected account header, not the other account's session.
  res.cookie(getSessionCookieName(userId), token, cookieOptions);

  // Migrate the single-cookie session used by older SofterGram releases.
  res.clearCookie("jwt", { ...cookieOptions, path: "/" });
  res.clearCookie("jwt", { ...cookieOptions, path: "/api/auth" });

  return token;
};
