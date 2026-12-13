import express from "express";
import {
  checkAuth,
  linkTelegram,
  login,
  logout,
  signup,
  unlinkTelegram,
  updateProfile,
} from "../controllers/auth.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.post("/logout", protectRoute, logout);

router.put("/update-profile", protectRoute, updateProfile);
router.post("/telegram/link", protectRoute, linkTelegram);
router.delete("/telegram/link", protectRoute, unlinkTelegram);

router.get("/check", protectRoute, checkAuth);

export default router;
