require("dotenv").config();
const path = require("path");
const express = require("express");
const mqtt = require("mqtt");
const { getUVContract } = require("./src/contractClient");
const {
  getUvCategory,
  getUvAlert,
  computeDataHash,
  readReadings
} = require("./src/utils");

const PORT = Number(process.env.PORT || 3000);
const BROKER_URL = process.env.MQTT_BROKER_URL || "mqtt://broker.hivemq.com";
const TOPIC = process.env.MQTT_TOPIC || "uvsense/campus/team-uv-monitoring/data";
const MAX_HISTORY = 120;

let latestSensor = null;
const latestByDevice = new Map();
const sensorHistory = [];
const knownDevices = new Set();

const mqttClient = mqtt.connect(BROKER_URL, {
  clientId: `uv-dashboard-${Math.random().toString(16).slice(2, 8)}`,
  connectTimeout: 10_000,
  reconnectPeriod: 2_000
});

mqttClient.on("connect", () => {
  console.log("✅ Dashboard MQTT terhubung:", BROKER_URL);
  mqttClient.subscribe(TOPIC, (error) => {
    if (error) {
      console.error("❌ Dashboard gagal subscribe:", error.message);
    } else {
      console.log("👂 Dashboard mendengarkan topic:", TOPIC);
    }
  });
});

mqttClient.on("message", (topic, message) => {
  let raw;
  try {
    raw = JSON.parse(message.toString());
  } catch {
    return;
  }

  const deviceId = String(raw.deviceId || "").trim();
  const uvIndex = Number(raw.uvIndex);
  const lux = Number(raw.lux);
  const source = String(raw.source || "simulator");

  if (!deviceId || raw.uvIndex == null || raw.lux == null || Number.isNaN(uvIndex) || Number.isNaN(lux)) {
    return;
  }

  const category = getUvCategory(uvIndex);
  const alert = getUvAlert(category);
  const entry = {
    deviceId,
    uvIndex,
    lux,
    category,
    alert,
    source,
    timestamp: String(raw.timestamp || new Date().toISOString()),
    receivedAtMs: Date.now()
  };

  latestSensor = entry;
  latestByDevice.set(deviceId, entry);
  knownDevices.add(deviceId);
  sensorHistory.push(entry);

  if (sensorHistory.length > MAX_HISTORY) {
    sensorHistory.splice(0, sensorHistory.length - MAX_HISTORY);
  }
});

mqttClient.on("error", (error) => {
  console.error("❌ Dashboard MQTT error:", error.message);
});

const app = express();
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/sensor-latest", (req, res) => {
  const deviceFilter = String(req.query.device || "ALL");
  const selected =
    deviceFilter === "ALL"
      ? latestSensor
      : latestByDevice.get(deviceFilter) || null;

  res.json({
    overallLatest: latestSensor,
    latest: selected,
    devices: Array.from(knownDevices).sort(),
    serverTime: Date.now()
  });
});

app.get("/api/sensor-history", (req, res) => {
  const deviceFilter = String(req.query.device || "ALL");
  const filtered =
    deviceFilter === "ALL"
      ? sensorHistory
      : sensorHistory.filter((item) => item.deviceId === deviceFilter);

  res.json({ history: filtered.slice(-20) });
});

app.get("/api/status", async (req, res) => {
  try {
    const { provider, contract, info } = getUVContract(false);
    const code = await provider.getCode(contract.address);
    if (code === "0x") {
      return res.json({
        online: false,
        contractAddress: info.address,
        error: "Bytecode kosong. Pastikan hardhat node aktif & jalankan ulang deploy.js."
      });
    }

    const [latestBlock, totalRecords] = await Promise.all([
      provider.getBlockNumber(),
      contract.getCount()
    ]);

    res.json({
      online: true,
      networkUrl: info.networkUrl,
      contractAddress: info.address,
      latestBlock,
      totalRecords: totalRecords.toNumber()
    });
  } catch (err) {
    res.json({ online: false, error: err.message });
  }
});

app.get("/api/records", async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit || "15", 10), 1), 50);
  const deviceFilter = String(req.query.device || "ALL");

  try {
    const { provider, contract, info } = getUVContract(false);
    const code = await provider.getCode(contract.address);
    if (code === "0x") {
      return res.status(503).json({
        error: "Contract belum tersedia. Jalankan scripts/deploy.js --network localhost."
      });
    }

    const [latestBlock, countBn] = await Promise.all([
      provider.getBlockNumber(),
      contract.getCount()
    ]);
    const totalRecords = countBn.toNumber();

    const localReadings = readReadings();
    const localMap = new Map();
    for (const r of localReadings) {
      if (typeof r.recordIndex === "number") {
        localMap.set(r.recordIndex, r);
        if (r.deviceId) knownDevices.add(r.deviceId);
      }
    }

    const records = [];
    const scanFloor = Math.max(0, totalRecords - 100);

    for (let i = totalRecords - 1; i >= scanFloor && records.length < limit; i -= 1) {
      const rec = await contract.getRecord(i);
      const onChainDevice = rec[0];
      const onChainHash = rec[1];
      const blockTs = rec[2].toNumber();

      knownDevices.add(onChainDevice);
      if (deviceFilter !== "ALL" && onChainDevice !== deviceFilter) {
        continue;
      }

      const local = localMap.get(i) || null;
      let verification = "ON_CHAIN_ONLY";
      let expectedHash = null;

      if (local) {
        expectedHash = computeDataHash(local);
        verification = expectedHash === onChainHash ? "VERIFIED" : "TAMPERED";
      }

      records.push({
        index: i,
        deviceId: onChainDevice,
        uvIndex: local ? local.uvIndex : null,
        lux: local ? local.lux : null,
        category: local ? local.category : null,
        source: local ? local.source : "-",
        onChainHash,
        expectedHash,
        verification,
        txHash: local ? local.txHash : null,
        timestamp: local ? local.timestamp : new Date(blockTs * 1000).toISOString(),
        blockTimestamp: blockTs
      });
    }

    res.json({
      latestBlock,
      totalRecords,
      contractAddress: info.address,
      devices: Array.from(knownDevices).sort(),
      records
    });
  } catch (err) {
    res.status(503).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 UV Monitoring Dashboard berjalan di http://localhost:${PORT}`);
});