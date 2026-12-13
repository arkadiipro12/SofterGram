import User from "../models/user.model.js";
import CollectibleUsername from "../models/collectibleUsername.model.js";
import MarketplaceOrder from "../models/marketplaceOrder.model.js";

const publicCollectible = (item) => ({
  _id: item._id,
  username: item.username,
  description: item.description,
  priceTon: item.priceTon,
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
      .sort({ priceTon: 1, createdAt: -1 })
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

export const requestPurchase = async (req, res) => {
  try {
    const item = await CollectibleUsername.findOne({
      _id: req.params.id,
      status: "listed",
    });
    if (!item) {
      return res.status(409).json({ message: "This username is no longer available" });
    }
    if (String(item.ownerId || "") === String(req.user._id)) {
      return res.status(409).json({ message: "You cannot purchase your own listing" });
    }

    const alreadyPrimary = await User.exists({ username: item.username });
    if (alreadyPrimary) {
      await CollectibleUsername.deleteOne({ _id: item._id, status: "listed" });
      return res.status(409).json({ message: "This username has already been claimed as a primary account name" });
    }

    const reserved = await CollectibleUsername.findOneAndUpdate(
      { _id: item._id, status: "listed" },
      {
        $set: {
          status: "reserved",
          reservedBy: req.user._id,
          reservedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!reserved) {
      return res.status(409).json({ message: "This username is no longer available" });
    }

    try {
      const order = await MarketplaceOrder.create({
        collectibleUsernameId: reserved._id,
        buyerId: req.user._id,
        priceTon: reserved.priceTon,
      });

      return res.status(201).json({
        message: "Purchase request created. The administrator must verify payment before the nickname is transferred.",
        order: {
          _id: order._id,
          username: reserved.username,
          priceTon: order.priceTon,
          status: order.status,
        },
      });
    } catch (error) {
      await CollectibleUsername.updateOne(
        { _id: reserved._id, status: "reserved", reservedBy: req.user._id },
        { $set: { status: "listed" }, $unset: { reservedBy: 1, reservedAt: 1 } }
      );
      throw error;
    }
  } catch (error) {
    console.error("Purchase request failed:", error);
    return res.status(500).json({ message: "Could not create purchase request" });
  }
};

export const listMyCollectible = async (req, res) => {
  const priceTon = Number(req.body?.priceTon);
  if (!Number.isFinite(priceTon) || priceTon < 0.01 || priceTon > 1000000) {
    return res.status(400).json({ message: "Price must be between 0.01 and 1,000,000 TON" });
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
    current.priceTon = priceTon;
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
