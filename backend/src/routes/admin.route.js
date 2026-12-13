import express from "express";
import {
  createInventoryItem,
  getAdminInventory,
  getAdminOrders,
  getAdminUsers,
  grantUsername,
  resolveOrder,
  revokeUsername,
  updateInventoryItem,
} from "../controllers/admin.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/admin.middleware.js";

const router = express.Router();

router.use(protectRoute, requireAdmin);
router.get("/users", getAdminUsers);
router.get("/usernames", getAdminInventory);
router.post("/usernames", createInventoryItem);
router.patch("/usernames/:id", updateInventoryItem);
router.post("/usernames/:id/grant", grantUsername);
router.post("/usernames/:id/revoke", revokeUsername);
router.get("/orders", getAdminOrders);
router.post("/orders/:id/:action", resolveOrder);

export default router;
