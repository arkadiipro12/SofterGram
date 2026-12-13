import { randomUUID } from "node:crypto";
import User from "../models/user.model.js";
import CollectibleUsername from "../models/collectibleUsername.model.js";
import MarketplaceOrder from "../models/marketplaceOrder.model.js";
import MarketplaceSettings from "../models/marketplaceSettings.model.js";
import { telegramApi } from "../lib/telegram.js";
import { isTelegramWebhookReady } from "../lib/telegramWebhookState.js";

const publicCollectible = (item) => ({
  _id: item._id,
  username: item.username,
  description: item.description,
  priceStars: item.priceStars || 100,
  status: item.status,
  active: item.active,
  createdAt: item.createdAt,
});

export const getMarketplaceItems = async (_req, res) => {
  try {
    const primaryUsernames = await User.distinct("username");
    const items = await CollectibleUsername.find({
      status: "listed",
      username: { $nin: primaryUsernames },
    })
      .sort({ priceStars: 1, createdAt: -1 })
      .lean();
    return res.status(200).json(items.map(publicCollectible));
  } catch (error) {
    console.error("Marketplace list failed:", error);
    return res.status(500).json({ message: "Could not load marketplace" });
  }
};

export const getMyCollectibles = async (req, res) => {
  try {
    const items = await CollectibleUsername.find({
      ownerId: req.user._id,
      status: { $in: ["owned", "listed"] },
    }).sort({ createdAt: -1 });
    return res.status(200).json(items.map(publicCollectible));
  } catch (error) {
    console.error("Could not load owned usernames:", error);
    return res.status(500).json({ message: "Could not load your usernames" });
  }
};

export const createStarsInvoice = async (req, res) => {
  let reservedItem = null;
  let order = null;

  try {
    if (!req.user.telegramId) {
      return res.status(409).json({
        message: "Link your Telegram account in Settings before buying with Telegram Stars.",
      });
    }
    if (
      !process.env.TELEGRAM_BOT_TOKEN ||
      !process.env.PUBLIC_BACKEND_URL ||
      !process.env.TELEGRAM_WEBHOOK_SECRET ||
      !isTelegramWebhookReady()
    ) {
      return res.status(503).json({
        message: "Telegram Stars checkout is unavailable until the secure payment webhook is configured.",
      });
    }

    const listing = await CollectibleUsername.findOne({
      _id: req.params.id,
      status: "listed",
    });
    if (!listing) {
      return res.status(409).json({ message: "This username is no longer available" });
    }
    if (String(listing.ownerId || "") === String(req.user._id)) {
      return res.status(409).json({ message: "You cannot buy your own nickname" });
    }
    if (await User.exists({ username: listing.username })) {
      await CollectibleUsername.deleteOne({ _id: listing._id, status: "listed" });
      return res.status(409).json({ message: "This nickname has already been claimed as a main account username" });
    }

    reservedItem = await CollectibleUsername.findOneAndUpdate(
      { _id: listing._id, status: "listed" },
      {
        $set: {
          status: "reserved",
          reservedBy: req.user._id,
          reservedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!reservedItem) {
      return res.status(409).json({ message: "This nickname was just reserved by someone else" });
    }

    const priceStars = Math.max(1, Math.floor(Number(reservedItem.priceStars) || 100));
    const payload = `sg_${randomUUID().replace(/-/g, "")}`;

    order = await MarketplaceOrder.create({
      collectibleUsernameId: reservedItem._id,
      buyerId: req.user._id,
      sellerId: reservedItem.ownerId || null,
      priceStars,
      status: "pending_payment",
      invoicePayload: payload,
      telegramUserId: String(req.user.telegramId),
    });

    const invoiceUrl = await telegramApi("createInvoiceLink", {
      title: `@${reservedItem.username}`,
      description: `Additional SofterGram username @${reservedItem.username}`,
      payload,
      currency: "XTR",
      prices: [{ label: `@${reservedItem.username}`, amount: priceStars }],
    });

    order.invoiceUrl = invoiceUrl;
    await order.save();

    return res.status(201).json({
      message: "Telegram Stars invoice is ready",
      invoiceUrl,
      order: {
        _id: order._id,
        username: reservedItem.username,
        priceStars,
        status: order.status,
      },
    });
  } catch (error) {
    if (order?._id) {
      await MarketplaceOrder.updateOne(
        { _id: order._id, status: "pending_payment" },
        { $set: { status: "cancelled", adminNote: "Invoice creation failed." } }
      ).catch(() => {});
    }
    if (reservedItem?._id) {
      await CollectibleUsername.updateOne(
        { _id: reservedItem._id, status: "reserved", reservedBy: req.user._id },
        { $set: { status: "listed" }, $unset: { reservedBy: 1, reservedAt: 1 } }
      ).catch(() => {});
    }

    console.error("Stars invoice creation failed:", error);
    const status = error?.code === "TELEGRAM_NOT_CONFIGURED" ? 503 : 500;
    return res.status(status).json({
      message: error?.code === "TELEGRAM_NOT_CONFIGURED"
        ? "Telegram Stars are not configured on the server"
        : "Could not create a Telegram Stars invoice",
    });
  }
};

export const listMyCollectible = async (req, res) => {
  const priceStars = Number(req.body?.priceStars);
  if (!Number.isSafeInteger(priceStars) || priceStars < 1 || priceStars > 100000000) {
    return res.status(400).json({ message: "Price must be a whole number of Telegram Stars" });
  }

  try {
    const current = await CollectibleUsername.findOne({
      _id: req.params.id,
      ownerId: req.user._id,
      status: "owned",
    });
    if (!current) return res.status(404).json({ message: "Owned username not found" });

    if (await User.exists({ username: current.username })) {
      return res.status(409).json({ message: "This nickname is already used as a primary SofterGram username" });
    }

    current.status = "listed";
    current.priceStars = priceStars;
    current.active = false;
    await current.save();
    return res.status(200).json(publicCollectible(current));
  } catch (error) {
    console.error("Could not list owned username:", error);
    return res.status(500).json({ message: "Could not list username" });
  }
};

export const delistMyCollectible = async (req, res) => {
  try {
    const item = await CollectibleUsername.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.user._id, status: "listed" },
      { $set: { status: "owned" } },
      { new: true }
    );
    if (!item) return res.status(404).json({ message: "Your listed username was not found" });
    return res.status(200).json(publicCollectible(item));
  } catch (error) {
    console.error("Could not delist username:", error);
    return res.status(500).json({ message: "Could not delist username" });
  }
};

export const toggleCollectible = async (req, res) => {
  try {
    const item = await CollectibleUsername.findOne({
      _id: req.params.id,
      ownerId: req.user._id,
      status: "owned",
    });
    if (!item) return res.status(404).json({ message: "Owned username not found" });

    item.active = !item.active;
    await item.save();
    return res.status(200).json(publicCollectible(item));
  } catch (error) {
    console.error("Could not toggle username:", error);
    return res.status(500).json({ message: "Could not update username" });
  }
};

export const getMyOrders = async (req, res) => {
  try {
    const orders = await MarketplaceOrder.find({ buyerId: req.user._id })
      .populate("collectibleUsernameId", "username")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json(orders);
  } catch (error) {
    console.error("Could not load purchase history:", error);
    return res.status(500).json({ message: "Could not load purchase history" });
  }
};

export const getMarketplaceDefaults = async (_req, res) => {
  try {
    const settings = await MarketplaceSettings.findOneAndUpdate(
      { key: "main" },
      { $setOnInsert: { defaultPriceStars: 100 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();
    return res.status(200).json({
      defaultPriceStars: settings.defaultPriceStars,
    });
  } catch (error) {
    console.error("Could not load marketplace settings:", error);
    return res.status(500).json({ message: "Could not load marketplace settings" });
  }
};
