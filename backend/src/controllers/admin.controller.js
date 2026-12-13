import User from "../models/user.model.js";
import CollectibleUsername from "../models/collectibleUsername.model.js";
import MarketplaceOrder from "../models/marketplaceOrder.model.js";
import MarketplaceSale from "../models/marketplaceSale.model.js";
import MarketplaceSettings from "../models/marketplaceSettings.model.js";
import { telegramApi } from "../lib/telegram.js";

const normalizeUsername = (value) =>
  typeof value === "string" ? value.trim().replace(/^@/, "").toLowerCase() : "";

async function getOrCreateSettings() {
  return MarketplaceSettings.findOneAndUpdate(
    { key: "main" },
    { $setOnInsert: { defaultPriceStars: 100 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

export const getAdminUsers = async (_req, res) => {
  try {
    const users = await User.find({})
      .select("_id username fullName role telegramUsername createdAt")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(users);
  } catch (error) {
    console.error("Admin users query failed:", error);
    return res.status(500).json({ message: "Could not load users" });
  }
};

export const getAdminInventory = async (_req, res) => {
  try {
    const items = await CollectibleUsername.find({})
      .populate("ownerId", "username fullName")
      .populate("reservedBy", "username fullName")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(items);
  } catch (error) {
    console.error("Admin inventory query failed:", error);
    return res.status(500).json({ message: "Could not load username inventory" });
  }
};

export const createInventoryItem = async (req, res) => {
  const username = normalizeUsername(req.body?.username);
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";

  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    return res.status(400).json({ message: "Username must contain 3–24 letters, numbers, or underscores" });
  }

  try {
    const settings = await getOrCreateSettings();
    const suppliedPrice = req.body?.priceStars;
    const priceStars = suppliedPrice === undefined || suppliedPrice === ""
      ? settings.defaultPriceStars
      : Number(suppliedPrice);

    if (!Number.isSafeInteger(priceStars) || priceStars < 1 || priceStars > 100000000) {
      return res.status(400).json({ message: "Price must be a whole number of Telegram Stars" });
    }

    const existing = await User.findOne({ username }).select("_id");
    if (existing) {
      return res.status(409).json({ message: "This username is already used as a main SofterGram username" });
    }

    const item = await CollectibleUsername.create({
      username,
      priceStars,
      description,
      status: "listed",
      createdBy: req.user._id,
    });
    return res.status(201).json(item);
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "This collectible username already exists" });
    }
    console.error("Could not create collectible username:", error);
    return res.status(500).json({ message: "Could not create username" });
  }
};

export const updateInventoryItem = async (req, res) => {
  const updates = {};
  if (req.body?.priceStars !== undefined) {
    const priceStars = Number(req.body.priceStars);
    if (!Number.isSafeInteger(priceStars) || priceStars < 1 || priceStars > 100000000) {
      return res.status(400).json({ message: "Price must be a whole number of Telegram Stars" });
    }
    updates.priceStars = priceStars;
  }
  if (typeof req.body?.description === "string") {
    updates.description = req.body.description.trim().slice(0, 280);
  }
  if (typeof req.body?.status === "string") {
    if (!["listed", "delisted"].includes(req.body.status)) {
      return res.status(400).json({ message: "Only listed or delisted status can be selected here" });
    }
    updates.status = req.body.status;
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: "No valid fields supplied" });
  }

  try {
    const item = await CollectibleUsername.findOneAndUpdate(
      { _id: req.params.id, status: { $ne: "reserved" } },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ message: "Username not found or currently reserved" });
    return res.status(200).json(item);
  } catch (error) {
    console.error("Could not update inventory item:", error);
    return res.status(500).json({ message: "Could not update username" });
  }
};

export const grantUsername = async (req, res) => {
  const targetUsername = normalizeUsername(req.body?.targetUsername);
  if (!/^[a-z0-9_]{3,24}$/.test(targetUsername)) {
    return res.status(400).json({ message: "Enter a valid recipient username" });
  }

  try {
    const target = await User.findOne({ username: targetUsername }).select("_id username");
    if (!target) return res.status(404).json({ message: "Recipient user not found" });

    const currentItem = await CollectibleUsername.findById(req.params.id).select("username");
    if (!currentItem) return res.status(404).json({ message: "Username not found" });
    if (await User.exists({ username: currentItem.username })) {
      return res.status(409).json({ message: "This nickname is already used as a primary SofterGram username" });
    }

    const item = await CollectibleUsername.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ["listed", "delisted", "owned"] } },
      {
        $set: { ownerId: target._id, status: "owned", active: false },
        $unset: { reservedBy: 1, reservedAt: 1 },
      },
      { new: true }
    );
    if (!item) return res.status(409).json({ message: "This username is reserved or unavailable" });

    return res.status(200).json({
      message: `@${item.username} assigned to @${target.username}`,
      item,
    });
  } catch (error) {
    console.error("Could not grant username:", error);
    return res.status(500).json({ message: "Could not grant username" });
  }
};

export const revokeUsername = async (req, res) => {
  try {
    const item = await CollectibleUsername.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ["owned", "listed", "delisted"] } },
      {
        $set: { ownerId: null, status: "delisted", active: false },
        $unset: { reservedBy: 1, reservedAt: 1 },
      },
      { new: true }
    );
    if (!item) return res.status(404).json({ message: "Username not found or currently reserved" });

    return res.status(200).json({ message: `@${item.username} revoked`, item });
  } catch (error) {
    console.error("Could not revoke username:", error);
    return res.status(500).json({ message: "Could not revoke username" });
  }
};

export const getAdminOrders = async (_req, res) => {
  try {
    const orders = await MarketplaceOrder.find({})
      .populate("buyerId", "username fullName telegramUsername")
      .populate("sellerId", "username fullName")
      .populate("collectibleUsernameId", "username priceStars status")
      .populate("resolvedBy", "username")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(orders);
  } catch (error) {
    console.error("Admin orders query failed:", error);
    return res.status(500).json({ message: "Could not load orders" });
  }
};

export const getAdminSales = async (_req, res) => {
  try {
    const sales = await MarketplaceSale.find({})
      .populate("buyerId", "username fullName")
      .populate("sellerId", "username fullName")
      .sort({ soldAt: -1 })
      .lean();
    return res.status(200).json(sales);
  } catch (error) {
    console.error("Admin sales history query failed:", error);
    return res.status(500).json({ message: "Could not load sales history" });
  }
};

export const getMarketplaceSettings = async (_req, res) => {
  try {
    const settings = await getOrCreateSettings();
    return res.status(200).json({
      defaultPriceStars: settings.defaultPriceStars,
    });
  } catch (error) {
    console.error("Marketplace settings query failed:", error);
    return res.status(500).json({ message: "Could not load marketplace settings" });
  }
};

export const updateMarketplaceSettings = async (req, res) => {
  const defaultPriceStars = Number(req.body?.defaultPriceStars);
  if (!Number.isSafeInteger(defaultPriceStars) || defaultPriceStars < 1 || defaultPriceStars > 100000000) {
    return res.status(400).json({ message: "Default price must be a whole number of Telegram Stars" });
  }

  try {
    const settings = await MarketplaceSettings.findOneAndUpdate(
      { key: "main" },
      { $set: { defaultPriceStars } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return res.status(200).json({
      defaultPriceStars: settings.defaultPriceStars,
      message: "Marketplace default price updated",
    });
  } catch (error) {
    console.error("Could not update marketplace settings:", error);
    return res.status(500).json({ message: "Could not update marketplace settings" });
  }
};

export const resolveOrder = async (req, res) => {
  const action = req.params.action;
  if (!["approve", "reject"].includes(action)) {
    return res.status(400).json({ message: "Invalid order action" });
  }

  let order;
  try {
    order = await MarketplaceOrder.findOne({
      _id: req.params.id,
      status: { $in: ["pending", "pending_payment"] },
    });
    if (!order) return res.status(404).json({ message: "Pending order not found" });

    if (order.status === "pending_payment" && action === "approve") {
      return res.status(409).json({
        message: "Telegram Stars orders are approved automatically only after Telegram confirms successful_payment.",
      });
    }

    const item = await CollectibleUsername.findOne({
      _id: order.collectibleUsernameId,
      status: "reserved",
      reservedBy: order.buyerId,
    });
    if (!item) {
      return res.status(409).json({ message: "Reserved username no longer matches this order" });
    }

    if (action === "approve") {
      item.ownerId = order.buyerId;
      item.status = "owned";
      item.active = false;
      item.reservedBy = null;
      item.reservedAt = null;
      await item.save();
      order.status = "approved";
    } else {
      item.status = "listed";
      item.reservedBy = null;
      item.reservedAt = null;
      await item.save();
      order.status = "rejected";
    }

    order.resolvedBy = req.user._id;
    order.resolvedAt = new Date();
    order.adminNote = typeof req.body?.adminNote === "string"
      ? req.body.adminNote.trim().slice(0, 500)
      : action === "reject" && order.invoiceUrl
        ? "Rejected by administrator; payment will be declined at Telegram checkout."
        : "";
    await order.save();

    return res.status(200).json({
      message: action === "approve" ? "Legacy order approved" : "Order rejected and username relisted",
      order,
    });
  } catch (error) {
    console.error("Could not resolve marketplace order:", error);
    return res.status(500).json({ message: "Could not update order" });
  }
};

export const refundOrder = async (req, res) => {
  try {
    const order = await MarketplaceOrder.findOne({
      _id: req.params.id,
      status: "refund_required",
    });
    if (!order || !order.telegramPaymentChargeId || !order.telegramUserId) {
      return res.status(404).json({ message: "Order is not waiting for a Telegram Stars refund" });
    }

    await telegramApi("refundStarPayment", {
      user_id: Number(order.telegramUserId),
      telegram_payment_charge_id: order.telegramPaymentChargeId,
    });

    order.status = "refunded";
    order.resolvedBy = req.user._id;
    order.resolvedAt = new Date();
    order.adminNote = "Telegram Stars refund completed by administrator.";
    await order.save();

    await CollectibleUsername.updateOne(
      { _id: order.collectibleUsernameId, status: "reserved", reservedBy: order.buyerId },
      { $set: { status: "listed" }, $unset: { reservedBy: 1, reservedAt: 1 } }
    );

    return res.status(200).json({ message: "Telegram Stars refunded", order });
  } catch (error) {
    console.error("Admin refund failed:", error);
    return res.status(502).json({ message: error.message || "Telegram Stars refund failed" });
  }
};

export const getAdminStats = async (_req, res) => {
  try {
    const [users, listed, sold, totalStars] = await Promise.all([
      User.countDocuments({}),
      CollectibleUsername.countDocuments({ status: "listed" }),
      MarketplaceSale.countDocuments({}),
      MarketplaceSale.aggregate([
        { $group: { _id: null, total: { $sum: "$amountStars" } } },
      ]),
    ]);
    return res.status(200).json({
      users,
      listed,
      sold,
      totalStars: totalStars[0]?.total || 0,
    });
  } catch (error) {
    console.error("Admin stats failed:", error);
    return res.status(500).json({ message: "Could not load stats" });
  }
};
