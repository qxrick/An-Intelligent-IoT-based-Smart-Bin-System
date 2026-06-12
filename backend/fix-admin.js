// fix-admin.js
// Run this ONCE to ensure admin account exists with correct credentials.
// Usage: node fix-admin.js
//
// This does NOT delete any bins, collectors, or SMS logs.
// It only upserts the admin user with the correct hashed password.

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/smartbin_udom";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "grp009";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@udom.ac.tz";
const ADMIN_NAME = process.env.ADMIN_NAME || "System Administrator";
const ADMIN_PHONE = process.env.ADMIN_PHONE || "+255747026773";

async function fixAdmin() {
  await mongoose.connect(MONGO_URI);
  console.log("✅ MongoDB connected:", MONGO_URI);

  // Use raw collection to avoid pre-save hooks doubling the hash
  const db = mongoose.connection.db;
  const users = db.collection("users");

  const hashed = await bcrypt.hash(ADMIN_PASSWORD, 12);

  const result = await users.findOneAndUpdate(
    { $or: [{ username: ADMIN_USERNAME }, { email: ADMIN_EMAIL }] },
    {
      $set: {
        name: ADMIN_NAME,
        username: ADMIN_USERNAME,
        email: ADMIN_EMAIL,
        phone: ADMIN_PHONE,
        password: hashed,
        role: "admin",
        status: "active",
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true, returnDocument: "after" },
  );

  console.log("\n╔══════════════════════════════════════════════════╗");
  console.log("║  ✅ Admin account fixed                          ║");
  console.log("╠══════════════════════════════════════════════════╣");
  console.log(`║  Username : ${ADMIN_USERNAME.padEnd(36)}║`);
  console.log(`║  Password : ${ADMIN_PASSWORD.padEnd(36)}║`);
  console.log(`║  Email    : ${ADMIN_EMAIL.padEnd(36)}║`);
  console.log(`║  Role     : admin                                ║`);
  console.log("╚══════════════════════════════════════════════════╝\n");

  await mongoose.disconnect();
  process.exit(0);
}

fixAdmin().catch((err) => {
  console.error("❌ Error:", err.message);
  process.exit(1);
});
