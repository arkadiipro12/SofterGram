import express from "express";
import {
  createStarsInvoice,
  delistMyCollectible,
  getMarketplaceDefaults,
  getMarketplaceItems,
  getMyCollectibles,
  getMyOrders,
  listMyCollectible,
  toggleCollectible,
} from "../controllers/marketplace.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

// Public catalogue and the default price can be viewed without signing in.
router.get("/", getMarketplaceItems);
router.get("/defaults", getMarketplaceDefaults);

// The user must be signed in for purchases and owned nickname management.
router.get("/mine", protectRoute, getMyCollectibles);
router.get("/orders/mine", protectRoute, getMyOrders);
router.post("/:id/checkout", protectRoute, createStarsInvoice);
router.post("/:id/list", protectRoute, listMyCollectible);
router.post("/:id/delist", protectRoute, delistMyCollectible);
router.post("/:id/toggle", protectRoute, toggleCollectible);

export default router;
