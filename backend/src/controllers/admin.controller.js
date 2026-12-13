import User from "../models/user.model.js";
import CollectibleUsername from "../models/collectibleUsername.model.js";
import MarketplaceOrder from "../models/marketplaceOrder.model.js";

const normalizeUsername = (value) =>
  typeof value === "string" ? value.trim().replace(/^@/, "").toLowerCase() : "";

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
  const priceTon = Number(req.body?.priceTon);
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";

  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    return res.status(400).json({ message: "Username must contain 3–24 letters, numbers, or underscores" });
  }
  if (!Number.isFinite(priceTon) || priceTon < 0.01 || priceTon > 1000000) {
    return res.status(400).json({ message: "Price must be between 0.01 and 1,000,000 TON" });
  }

  try {
    const existing = await User.findOne({ username }).select("_id");
    if (existing) {
      return res.status(409).json({ message: "This username is already used as a main SofterGram username" });
    }

    const item = await CollectibleUsername.create({
      username,
      priceTon,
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
  if (req.body?.priceTon !== undefined) {
    const priceTon = Number(req.body.priceTon);
    if (!Number.isFinite(priceTon) || priceTon < 0.01 || priceTon > 1000000) {
      return res.status(400).json({ message: "Invalid price" });
    }
    updates.priceTon = priceTon;
  }
  if (typeof req.body?.description === "string") {
    updates.description = req.body.description.trim().slice(0, 280);
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: "No valid fields supplied" });
  }

  try {
    const item = await CollectibleUsername.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ message: "Username not found" });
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
        $set: {
          ownerId: target._id,
          status: "owned",
          active: false,
        },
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
        $set: {
          ownerId: null,
          status: "delisted",
          active: false,
        },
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
      .populate("buyerId", "username fullName")
      .populate("collectibleUsernameId", "username priceTon status")
      .populate("resolvedBy", "username")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();
    return res.status(200).json(orders);
  } catch (error) {
    console.error("Admin orders query failed:", error);
    return res.status(500).json({ message: "Could not load orders" });
  }
};

export const resolveOrder = async (req, res) => {
  const action = req.params.action;
  if (!["approve", "reject"].includes(action)) {
    return res.status(400).json({ message: "Invalid order action" });
  }

  let order;
  try {
    order = await MarketplaceOrder.findOneAndUpdate(
      { _id: req.params.id, status: "pending" },
      { $set: { status: "processing" } },
      { new: true }
    );
    if (!order) return res.status(404).json({ message: "Pending order not found" });

    const item = await CollectibleUsername.findOne({
      _id: order.collectibleUsernameId,
      status: "reserved",
      reservedBy: order.buyerId,
    });
    if (!item) {
      await MarketplaceOrder.updateOne({ _id: order._id, status: "processing" }, { $set: { status: "pending" } });
      return res.status(409).json({ message: "Reserved username no longer matches this order" });
    }

    const note = typeof req.body?.adminNote === "string"
      ? req.body.adminNote.trim().slice(0, 500)
      : "";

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
    order.adminNote = note;
    await order.save();

    return res.status(200).json({
      message: action === "approve" ? "Order approved and username assigned" : "Order rejected and username relisted",
      order,
    });
  } catch (error) {
    if (order?._id) {
      await MarketplaceOrder.updateOne(
        { _id: order._id, status: "processing" },
        { $set: { status: "pending" } }
      ).catch(() => {});
    }
    console.error("Could not resolve marketplace order:", error);
    return res.status(500).json({ message: "Could not update order" });
  }
};
