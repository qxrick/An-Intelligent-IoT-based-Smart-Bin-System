const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middlewares/auth");
const {
  getGatewaySettings,
  updateGatewaySettings,
  testGateway,
  sendManual,
  sendQuick,
  getSmsHistory,
  getSmsStats,
} = require("../controllers/smsController");

router.use(protect);
router.use(authorize("admin")); // all SMS routes require admin login

router.get("/gateway", getGatewaySettings);
router.put("/gateway", updateGatewaySettings);
router.post("/test", testGateway);
router.post("/send", sendManual);
router.post("/quick", sendQuick);
router.get("/history", getSmsHistory);
router.get("/stats", getSmsStats);

module.exports = router;
