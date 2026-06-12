const SmsGateway = require("../models/SmsGateway");
const SmsLog = require("../models/SmsLog");
const Collector = require("../models/Collector");
const SmartBin = require("../models/SmartBin");
const { sendSMS, getGatewayConfig } = require("../services/smsService");

// ── GET /api/sms/gateway ─────────────────────────────────────
// Return current gateway config + live stats
exports.getGatewaySettings = async (req, res, next) => {
  try {
    let cfg = await SmsGateway.findOne();
    if (!cfg) {
      cfg = await SmsGateway.create({
        gatewayIp: process.env.SMS_GATEWAY_IP || "192.168.1.15",
        gatewayPort: parseInt(process.env.SMS_GATEWAY_PORT) || 8080,
        endpoint: process.env.SMS_GATEWAY_ENDPOINT || "/send/sms",
      });
    }
    const [totalSent, totalFailed, lastSms] = await Promise.all([
      SmsLog.countDocuments({ status: "sent" }),
      SmsLog.countDocuments({ status: "failed" }),
      SmsLog.findOne({ status: "sent" })
        .sort({ sentAt: -1 })
        .select("sentAt collectorName message"),
    ]);
    res.json({
      success: true,
      data: {
        ...cfg.toObject(),
        apiEndpoint: `http://${cfg.gatewayIp}:${cfg.gatewayPort}${cfg.endpoint}`,
        totalSentAll: totalSent,
        totalFailedAll: totalFailed,
        lastSmsSent: lastSms,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── PUT /api/sms/gateway ─────────────────────────────────────
exports.updateGatewaySettings = async (req, res, next) => {
  try {
    const { gatewayIp, gatewayPort, endpoint, isEnabled } = req.body;
    let cfg = await SmsGateway.findOne();
    if (!cfg) cfg = new SmsGateway();
    if (gatewayIp !== undefined) cfg.gatewayIp = gatewayIp;
    if (gatewayPort !== undefined) {
      const parsedPort = parseInt(gatewayPort);
      if (!isNaN(parsedPort)) {
        cfg.gatewayPort = parsedPort;
      }
    }
    if (endpoint !== undefined) cfg.endpoint = endpoint;
    if (isEnabled !== undefined) cfg.isEnabled = isEnabled;
    await cfg.save();
    res.json({
      success: true,
      message: "SMS Gateway settings updated",
      data: cfg,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/sms/test ───────────────────────────────────────
exports.testGateway = async (req, res, next) => {
  try {
    const { phoneNumber } = req.body;
    const testPhone = phoneNumber || "+255700000000";
    const result = await sendSMS(
      testPhone,
      `Test SMS from University of Dodoma Smart Bin System.\nGateway is working correctly.\n${new Date().toLocaleString("en-TZ", { timeZone: "Africa/Dar_es_Salaam" })}`,
      {
        collectorName: "Test",
        messageType: "custom",
        triggeredBy: "manual",
        triggeredByUser: req.user?.name || "Admin",
      },
    );

    // Record test in gateway settings
    const cfg = await SmsGateway.findOne();
    if (cfg) {
      cfg.lastTestedAt = new Date();
      cfg.lastTestStatus = result.success ? "success" : "failed";
      if (result.success) cfg.lastConnectedAt = new Date();
      await cfg.save();
    }

    res.json({
      success: result.success,
      message: result.success
        ? "Test SMS sent successfully"
        : `Test SMS failed: ${result.error}`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/sms/send ───────────────────────────────────────
// Manual send from admin
exports.sendManual = async (req, res, next) => {
  try {
    const { collectorId, phoneNumber, message, messageType, binId } = req.body;
    if (!message)
      return res
        .status(400)
        .json({ success: false, message: "Message is required" });
    if (!phoneNumber && !collectorId)
      return res
        .status(400)
        .json({
          success: false,
          message: "Phone number or collector required",
        });

    let targetPhone = phoneNumber;
    let collectorName = "Manual";
    let collectorDoc = null;
    let relatedBin = null;
    let assignedBin = "";

    if (collectorId) {
      collectorDoc = await Collector.findById(collectorId).populate(
        "assignedBins",
        "binId name",
      );
      if (!collectorDoc)
        return res
          .status(404)
          .json({ success: false, message: "Collector not found" });
      targetPhone = collectorDoc.phone;
      collectorName = collectorDoc.name;
      assignedBin = collectorDoc.assignedBins?.[0]?.binId || "Backup";
    }

    if (binId) {
      const bin = await SmartBin.findOne({ binId: binId.toUpperCase() });
      relatedBin = bin?._id;
    }

    const result = await sendSMS(targetPhone, message, {
      collectorName,
      assignedBin,
      messageType: messageType || "custom",
      relatedBin,
      relatedCollector: collectorDoc?._id,
      triggeredBy: "manual",
      triggeredByUser: req.user?.name || "Admin",
    });

    res.json({
      success: result.success,
      message: result.success
        ? `SMS sent to ${collectorName} (${targetPhone})`
        : `Failed: ${result.error}`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// ── POST /api/sms/quick ──────────────────────────────────────
// Quick-action SMS button
exports.sendQuick = async (req, res, next) => {
  try {
    const { collectorId, actionType, binId } = req.body;
    if (!collectorId || !actionType)
      return res
        .status(400)
        .json({
          success: false,
          message: "collectorId and actionType required",
        });

    const collector = await Collector.findById(collectorId).populate(
      "assignedBins",
      "binId name location",
    );
    if (!collector)
      return res
        .status(404)
        .json({ success: false, message: "Collector not found" });

    let bin = null;
    if (binId) bin = await SmartBin.findOne({ binId: binId.toUpperCase() });
    if (!bin && collector.assignedBins?.[0]) bin = collector.assignedBins[0];

    const binName = bin?.name || "Smart Bin";
    const location =
      bin?.location?.building || bin?.location?.address || "UDOM";
    const assignedBin = bin?.binId || "N/A";

    const QUICK_MESSAGES = {
      bin_full: `Smart Bin Alert:\n${binName} located at ${location} is FULL.\nWaste collection is required immediately.\nUniversity of Dodoma Smart Bin System.`,
      collect_waste: `Collection Request:\nPlease collect waste from ${binName} at ${location}.\nUniversity of Dodoma Smart Bin System.`,
      maintenance: `Maintenance Required:\nPlease inspect ${binName} at ${location}.\nA maintenance request has been submitted.`,
      bin_locked: `Maintenance Notice:\n${binName} at ${location} has been locked.\nPlease inspect the bin.\nUniversity of Dodoma.`,
      device_offline: `Device Alert:\n${binName} is offline.\nPlease check the device and MQTT connection.\nUniversity of Dodoma.`,
      sync_failure: `System Alert:\n${binName} failed to synchronize with the Smart Bin Server.\nImmediate inspection required.`,
      inspection: `Inspection Request:\nPlease inspect ${binName} at ${location}.\nUniversity of Dodoma Smart Bin System.`,
    };

    const message = QUICK_MESSAGES[actionType];
    if (!message)
      return res
        .status(400)
        .json({
          success: false,
          message: `Unknown action type: ${actionType}`,
        });

    const result = await sendSMS(collector.phone, message, {
      collectorName: collector.name,
      assignedBin,
      messageType: actionType,
      relatedBin: bin?._id,
      relatedCollector: collector._id,
      triggeredBy: "manual",
      triggeredByUser: req.user?.name || "Admin",
    });

    res.json({
      success: result.success,
      message: result.success
        ? `Quick SMS sent to ${collector.name}`
        : `Failed: ${result.error}`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/sms/history ─────────────────────────────────────
exports.getSmsHistory = async (req, res, next) => {
  try {
    const { status, collectorName, limit = 100, page = 1 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (collectorName) filter.collectorName = new RegExp(collectorName, "i");

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [logs, total] = await Promise.all([
      SmsLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .populate("relatedBin", "binId name")
        .populate("relatedCollector", "name phone"),
      SmsLog.countDocuments(filter),
    ]);
    res.json({ success: true, count: logs.length, total, data: logs });
  } catch (err) {
    next(err);
  }
};

// ── GET /api/sms/stats ───────────────────────────────────────
exports.getSmsStats = async (req, res, next) => {
  try {
    const [total, sent, failed, pending, lastSms] = await Promise.all([
      SmsLog.countDocuments(),
      SmsLog.countDocuments({ status: "sent" }),
      SmsLog.countDocuments({ status: "failed" }),
      SmsLog.countDocuments({ status: "pending" }),
      SmsLog.findOne({ status: "sent" })
        .sort({ sentAt: -1 })
        .select("sentAt collectorName phoneNumber message"),
    ]);
    res.json({
      success: true,
      data: { total, sent, failed, pending, lastSms },
    });
  } catch (err) {
    next(err);
  }
};
