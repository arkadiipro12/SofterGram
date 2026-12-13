import express from "express";
import {
  delistMyCollectible,
  getMarketplaceItems,
  getMyCollectibles,
  listMyCollectible,
  requestPurchase,
  toggleCollectible,
} from "../controllers/marketplace.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

// The catalogue is public; purchases and account-owned actions require a session.
router.get("/", getMarketplaceItems);
router.get("/mine", protectRoute, getMyCollectibles);
router.post("/:id/request", protectRoute, requestPurchase);
router.post("/:id/list", protectRoute, listMyCollectible);
router.post("/:id/delist", protectRoute, delistMyCollectible);
router.post("/:id/toggle", protectRoute, toggleCollectible);

export default router;
