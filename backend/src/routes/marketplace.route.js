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

router.use(protectRoute);
router.get("/", getMarketplaceItems);
router.get("/mine", getMyCollectibles);
router.post("/:id/request", requestPurchase);
router.post("/:id/list", listMyCollectible);
router.post("/:id/delist", delistMyCollectible);
router.post("/:id/toggle", toggleCollectible);

export default router;
