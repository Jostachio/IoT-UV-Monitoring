require("dotenv").config();
const mqtt = require("mqtt");
const { getUVContract } = require("./src/contractClient");
const {
  getUvCategory,
  getUvAlert,
  computeDataHash,
  saveReading
} = require("./src/utils");

const BROKER_URL = process.env.MQTT_BROKER_URL || "mqtt://broker.hivemq.com";
const TOPIC = process.env.MQTT_TOPIC || "uvsense/campus/team-uv-monitoring/data";

let txQueue = Promise.resolve();
function enqueueTx(task) {
  txQueue = txQueue.then(task).catch((err) => {
    console.error("❌ Queue tx error:", err.reason || err.message);
  });
  return txQueue;
}

const client = mqtt.connect(BROKER_URL, {
  connectTimeout: 10_000,
  reconnectPeriod: 2_000
});

client.on("connect", () => {
  console.log("✅ Processor terhubung:", BROKER_URL);
  client.subscribe(TOPIC, (error) => {
    if (error) {
      console.error("❌ Gagal subscribe:", error.message);
    } else {
      console.log("👂 Mendengarkan topic:", TOPIC);
    }
  });
});

client.on("message", (topic, message) => {
  let raw;
  try {
    raw = JSON.parse(message.toString());
  } catch {
    console.error("⚠️ Payload bukan JSON valid:", message.toString());
    return;
  }

  const deviceId = String(raw.deviceId || "").trim();
  const uvIndex = Number(raw.uvIndex);
  const lux = Number(raw.lux);
  const timestamp = String(raw.timestamp || new Date().toISOString());
  const source = String(raw.source || "simulator");

  if (!deviceId || raw.uvIndex == null || raw.lux == null || Number.isNaN(uvIndex) || Number.isNaN(lux)) {
    console.error("⚠️ Payload tidak lengkap:", raw);
    return;
  }

  const category = getUvCategory(uvIndex);
  const alert = getUvAlert(category);
  const receivedAt = new Date().toISOString();

  const normalized = { deviceId, uvIndex, lux, timestamp, source };
  const dataHash = computeDataHash(normalized);

  console.log("\n📥 Data diterima:", { ...normalized, category });
  console.log(
    alert.isAlert
      ? `🚨 [${alert.level}] ${alert.message}`
      : `✅ [${alert.level}] ${alert.message}`
  );
  console.log("🔐 SHA-256 Hash:", dataHash);

  enqueueTx(async () => {
    const { contract } = getUVContract(true);
    const tx = await contract.storeData(deviceId, dataHash);
    console.log("⏳ Tx sent:", tx.hash);

    const receipt = await tx.wait();
    const storedEvent =
      receipt.events && receipt.events.find((e) => e.event === "DataStored");
    const recordIndex = storedEvent
      ? storedEvent.args.index.toNumber()
      : (await contract.getCount()).toNumber() - 1;

    saveReading({
      recordIndex,
      deviceId,
      uvIndex,
      lux,
      category,
      alert,
      source,
      timestamp,
      receivedAt,
      dataHash,
      txHash: tx.hash,
      blockNumber: receipt.blockNumber
    });

    console.log(`⛓️ Stored on-chain! index=${recordIndex}, block=${receipt.blockNumber}`);
  });
});

client.on("error", (error) => console.error("❌ MQTT error:", error.message));

process.on("SIGINT", () => {
  console.log("\nMenutup processor...");
  client.end(false, {}, () => process.exit(0));
});