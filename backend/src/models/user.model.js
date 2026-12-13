import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 24,
      match: /^[a-z0-9_]+$/,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    passwordScheme: {
      type: String,
      enum: ["sha256-bcrypt-v1"],
      select: false,
    },
    profilePic: {
      type: String,
      default: "",
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    telegramId: {
      type: String,
      default: undefined,
    },
    telegramUsername: {
      type: String,
      default: "",
    },
    telegramFirstName: {
      type: String,
      default: "",
    },
    telegramPhotoUrl: {
      type: String,
      default: "",
    },
    telegramLinkedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, autoIndex: false }
);

userSchema.index({ username: 1 }, { unique: true, name: "username_1" });
userSchema.index(
  { telegramId: 1 },
  { unique: true, sparse: true, name: "telegramId_1" }
);

const User = mongoose.model("User", userSchema);

export default User;
