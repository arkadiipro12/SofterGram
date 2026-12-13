import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import CollectibleUsername from "../models/collectibleUsername.model.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketIds, io } from "../lib/socket.js";

export const getUsersForSidebar = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const users = await User.find({ _id: { $ne: loggedInUserId } })
      .select("-password")
      .sort({ fullName: 1 });

    const userIds = users.map((user) => user._id);
    const aliases = await CollectibleUsername.find({
      ownerId: { $in: userIds },
      status: "owned",
      active: true,
    }).select("username ownerId");

    const aliasesByOwner = new Map();
    for (const alias of aliases) {
      const key = String(alias.ownerId);
      const current = aliasesByOwner.get(key) || [];
      current.push(alias.username);
      aliasesByOwner.set(key, current);
    }

    const result = users.map((user) => ({
      ...user.toObject(),
      collectibleUsernames: aliasesByOwner.get(String(user._id)) || [],
    }));

    return res.status(200).json(result);
  } catch (error) {
    console.error("Error in getUsersForSidebar:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { id: userToChatId } = req.params;
    const myId = req.user._id;

    const messages = await Message.find({
      $or: [
        { senderId: myId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: myId },
      ],
    }).sort({ createdAt: 1 });

    return res.status(200).json(messages);
  } catch (error) {
    console.error("Error in getMessages controller:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { text, image } = req.body || {};
    const { id: receiverId } = req.params;
    const senderId = req.user._id;

    const receiver = await User.findById(receiverId).select("_id");
    if (!receiver) {
      return res.status(404).json({ message: "Recipient not found" });
    }

    const safeText = typeof text === "string" ? text.trim() : "";
    const hasImage = typeof image === "string" && image.startsWith("data:image/");
    if (!safeText && !hasImage) {
      return res.status(400).json({ message: "A message or image is required" });
    }
    if (safeText.length > 5000) {
      return res.status(400).json({ message: "Message is too long (maximum 5000 characters)" });
    }
    if (hasImage && image.length > 7_500_000) {
      return res.status(413).json({ message: "Image is too large" });
    }

    let imageUrl;
    if (hasImage) {
      const uploadResponse = await cloudinary.uploader.upload(image);
      imageUrl = uploadResponse.secure_url;
    }

    const newMessage = await Message.create({
      senderId,
      receiverId,
      text: safeText,
      image: imageUrl,
    });

    const receiverSocketIds = getReceiverSocketIds(receiverId);
    for (const socketId of receiverSocketIds) {
      io.to(socketId).emit("newMessage", newMessage);
    }

    return res.status(201).json(newMessage);
  } catch (error) {
    console.error("Error in sendMessage controller:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};
