import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { connectDB } from "../lib/db.js";
import User from "../models/user.model.js";

config();

const seedUsers = [
  ["emma_thompson", "Emma Thompson", "women/1"],
  ["olivia_miller", "Olivia Miller", "women/2"],
  ["sophia_davis", "Sophia Davis", "women/3"],
  ["ava_wilson", "Ava Wilson", "women/4"],
  ["isabella_brown", "Isabella Brown", "women/5"],
  ["mia_johnson", "Mia Johnson", "women/6"],
  ["charlotte_williams", "Charlotte Williams", "women/7"],
  ["amelia_garcia", "Amelia Garcia", "women/8"],
  ["james_anderson", "James Anderson", "men/1"],
  ["william_clark", "William Clark", "men/2"],
  ["benjamin_taylor", "Benjamin Taylor", "men/3"],
  ["lucas_moore", "Lucas Moore", "men/4"],
  ["henry_jackson", "Henry Jackson", "men/5"],
  ["alexander_martin", "Alexander Martin", "men/6"],
  ["daniel_rodriguez", "Daniel Rodriguez", "men/7"],
];

async function seedDatabase() {
  try {
    await connectDB();

    for (const [username, fullName, portrait] of seedUsers) {
      const password = await bcrypt.hash("123456", 12);
      await User.updateOne(
        { username },
        {
          $setOnInsert: {
            username,
            fullName,
            password,
            profilePic: `https://randomuser.me/api/portraits/${portrait}.jpg`,
          },
        },
        { upsert: true }
      );
    }

    console.log("Demo users are ready");
    process.exitCode = 0;
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exitCode = 1;
  } finally {
    const mongoose = await import("mongoose");
    await mongoose.default.disconnect();
  }
}

seedDatabase();
