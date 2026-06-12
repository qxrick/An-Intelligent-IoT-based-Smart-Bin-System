const dotenv = require("dotenv"),
  mongoose = require("mongoose");
dotenv.config();
const User = require("../models/User"),
  SmartBin = require("../models/SmartBin");
const Collector = require("../models/Collector"),
  Notification = require("../models/Notification");
const SmsGateway = require("../models/SmsGateway"),
  SmsLog = require("../models/SmsLog");

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("✅ MongoDB connected");
  await Promise.all([
    User.deleteMany(),
    SmartBin.deleteMany(),
    Collector.deleteMany(),
    Notification.deleteMany(),
    SmsGateway.deleteMany(),
    SmsLog.deleteMany(),
  ]);
  console.log("🗑️  Cleared existing data");

  // ── SMS Gateway Config ─────────────────────────────────────
  await SmsGateway.create({
    gatewayIp: process.env.SMS_GATEWAY_IP || "192.168.1.15",
    gatewayPort: parseInt(process.env.SMS_GATEWAY_PORT) || 8080,
    endpoint: process.env.SMS_GATEWAY_ENDPOINT || "/send/sms",
    isEnabled: true,
    lastTestStatus: "never",
  });
  console.log("📱 SMS Gateway config seeded");

  // ── Single Admin Account (raw to prevent double-hash) ───
  const bcrypt = require("bcryptjs");
  const adminPass = process.env.ADMIN_PASSWORD || "grp009";
  await User.collection.insertOne({
    name: process.env.ADMIN_NAME || "System Administrator",
    username: process.env.ADMIN_USERNAME || "admin",
    email: process.env.ADMIN_EMAIL || "admin@udom.ac.tz",
    phone: process.env.ADMIN_PHONE || "+255700000000",
    password: await bcrypt.hash(adminPass, 12),
    role: "admin",
    status: "active",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  console.log(`👤 Admin created → username: admin / password: ${adminPass}`);

  // ── 3 Smart Bins at UDOM ──────────────────────────────
  const bins = await SmartBin.insertMany([
    {
      binId: "BIN001",
      mac: "ece3348de0b0",
      name: "Bin 1",
      fillLevel: 34,
      sensorStatus: "offline",
      isOnline: false,
      syncStatus: "waiting",
      location: {
        address: "New Block 1, University of Dodoma",
        building: "New Block 1",
        latitude: -6.1722,
        longitude: 35.7395,
        zone: "Zone A",
      },
    },
    {
      binId: "BIN002",
      mac: "ece3348de0b1",
      name: "Bin 2",
      fillLevel: 72,
      sensorStatus: "offline",
      isOnline: false,
      syncStatus: "waiting",
      location: {
        address: "New Block 2, University of Dodoma",
        building: "New Block 2",
        latitude: -6.1735,
        longitude: 35.741,
        zone: "Zone B",
      },
    },
    {
      binId: "BIN003",
      mac: "ece3348de0b2",
      name: "Bin 3",
      fillLevel: 91,
      sensorStatus: "offline",
      isOnline: false,
      syncStatus: "waiting",
      location: {
        address: "New Block 3, University of Dodoma",
        building: "New Block 3",
        latitude: -6.1748,
        longitude: 35.7425,
        zone: "Zone C",
      },
    },
  ]);
  console.log(`🗑️  3 bins seeded at UDOM (offline — waiting for ESP32)`);

  // ── Collector User Accounts ────────────────────────────
  const collPass = await bcrypt.hash("Pass@2024!", 12);
  const mkUser = (name, username, email, phone) =>
    User.collection.insertOne({
      name,
      username,
      email,
      phone,
      password: collPass,
      role: "collector",
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  const u1r = await mkUser(
    "Jackson",
    "jackson",
    "jackson@smartbin.com",
    "+255700000001",
  );
  const u2r = await mkUser(
    "Arnold",
    "arnold",
    "arnold@smartbin.com",
    "+255747026773",
  );
  const u3r = await mkUser(
    "Hope",
    "hope",
    "hope@smartbin.com",
    "+255700000003",
  );
  const u4r = await mkUser(
    "Evaline",
    "evaline",
    "evaline@smartbin.com",
    "+255700000004",
  );
  const u1 = { _id: u1r.insertedId };
  const u2 = { _id: u2r.insertedId };
  const u3 = { _id: u3r.insertedId };
  const u4 = { _id: u4r.insertedId };

  // ── 4 Collectors ──────────────────────────────────────
  await Collector.insertMany([
    {
      name: "Jackson",
      phone: "+255700000001",
      email: "jackson@smartbin.com",
      assignedArea: "New Block 1",
      shiftStart: "06:00",
      shiftEnd: "14:00",
      status: "active",
      isOnline: true,
      userId: u1._id,
      assignedBins: [bins[0]._id],
      tripsCompleted: 12,
      rating: 4.7,
    },
    {
      name: "Arnold",
      phone: "+255747026773",
      email: "arnold@smartbin.com",
      assignedArea: "New Block 2",
      shiftStart: "06:00",
      shiftEnd: "14:00",
      status: "active",
      isOnline: true,
      userId: u2._id,
      assignedBins: [bins[1]._id],
      tripsCompleted: 10,
      rating: 4.5,
    },
    {
      name: "Hope",
      phone: "+255700000003",
      email: "hope@smartbin.com",
      assignedArea: "New Block 3",
      shiftStart: "14:00",
      shiftEnd: "22:00",
      status: "active",
      isOnline: false,
      userId: u3._id,
      assignedBins: [bins[2]._id],
      tripsCompleted: 8,
      rating: 4.6,
    },
    {
      name: "Evaline",
      phone: "+255700000004",
      email: "evaline@smartbin.com",
      assignedArea: "Backup",
      shiftStart: "06:00",
      shiftEnd: "14:00",
      status: "active",
      isOnline: false,
      userId: u4._id,
      assignedBins: [],
      tripsCompleted: 5,
      rating: 4.8,
    },
  ]);

  // Link bins → assigned collector
  const [col1, col2, col3] = await Collector.find({
    name: { $in: ["Jackson", "Arnold", "Hope"] },
  }).sort({ name: 1 });
  const collMap = { Jackson: col1, Arnold: col2, Hope: col3 };
  // Re-query after insertMany to get real _ids
  const allCols = await Collector.find({
    name: { $in: ["Jackson", "Arnold", "Hope"] },
  });
  for (const col of allCols) {
    const binIndex = col.name === "Jackson" ? 0 : col.name === "Arnold" ? 1 : 2;
    await SmartBin.findByIdAndUpdate(bins[binIndex]._id, {
      assignedCollector: col._id,
    });
  }
  console.log("👷 4 collectors seeded (Jackson, Arnold, Hope, Evaline)");

  console.log("\n╔══════════════════════════════════════════════════╗");
  console.log("║  ✅ UDOM SmartBin Seed Complete                  ║");
  console.log("╠══════════════════════════════════════════════════╣");
  console.log(`║  Admin Login:                                    ║`);
  console.log(`║  Username : admin                                ║`);
  console.log(
    `║  Password : ${process.env.ADMIN_PASSWORD || "grp009"}                               ║`,
  );
  console.log("║                                                  ║");
  console.log("║  Location : University of Dodoma (UDOM)          ║");
  console.log("║  Bins     : BIN001 · BIN002 · BIN003             ║");
  console.log("║  MQTT     : Waiting for ESP32 hardware           ║");
  console.log("╚══════════════════════════════════════════════════╝\n");
  process.exit(0);
};
seed().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
