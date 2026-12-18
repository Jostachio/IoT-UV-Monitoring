require("dotenv").config();
const mqtt = require("mqtt");

// Broker publik mengikuti contoh simulasi di materi kelas.
// Ubah MQTT_BROKER_URL di .env menjadi mqtt://localhost:1883 jika memakai Mosquitto lokal.
const BROKER_URL = process.env.MQTT_BROKER_URL || "mqtt://broker.hivemq.com";
const TOPIC = process.env.MQTT_TOPIC || "uvsense/campus/team-uv-monitoring/data";
const PUBLISH_INTERVAL_MS = Number(process.env.PUBLISH_INTERVAL_MS || 5000);

// 3 device virtual dengan variasi tingkat naungan (terbuka, semi-teduh, teduh)
const DEVICES = [
  { id: "uv-sensor-01", shadeFactor: 1.0 },
  { id: "uv-sensor-02", shadeFactor: 0.78 },
  { id: "uv-sensor-03", shadeFactor: 0.55 }
];

const client = mqtt.connect(BROKER_URL, {
  connectTimeout: 10_000,
  reconnectPeriod: 2_000
});
let publishTimer = null;
let deviceIndex = 0;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function simulateSensorData(device) {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;

  // Data simulasi: nilai UV cenderung naik menjelang tengah hari dan turun sore hari.
  // Ini bukan pengukuran cuaca sungguhan dan bukan model ilmiah untuk kalibrasi sensor.
  const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const cloudFactor = 0.70 + Math.random() * 0.30;
  const factor = daylight * cloudFactor * device.shadeFactor;

  const uvIndex = Number(clamp(factor * 11.5 + (Math.random() - 0.5) * 0.8, 0, 12).toFixed(1));
  const lux = Math.round(clamp(factor * 75_000 + (Math.random() - 0.5) * 5_000, 0, 100_000));

  return {
    deviceId: device.id,
    uvIndex,
    lux,
    timestamp: now.toISOString(),
    source: "simulator"
  };
}

client.on("connect", () => {
  console.log("✅ Sensor terhubung ke MQTT broker:", BROKER_URL);
  console.log("📡 Topic:", TOPIC);
  console.log(`📡 Devices: ${DEVICES.map((d) => d.id).join(", ")}`);
  console.log(`⏱️ Mengirim data bergantian setiap ${PUBLISH_INTERVAL_MS} ms. Tekan Ctrl+C untuk berhenti.`);

  const publishReading = () => {
    const device = DEVICES[deviceIndex % DEVICES.length];
    deviceIndex += 1;

    const payload = simulateSensorData(device);
    client.publish(TOPIC, JSON.stringify(payload), { qos: 0 }, (error) => {
      if (error) {
        console.error("❌ Gagal mengirim data:", error.message);
        return;
      }
      console.log("📤 Published:", JSON.stringify(payload));
    });
  };

  publishReading();
  if (publishTimer) clearInterval(publishTimer);
  publishTimer = setInterval(publishReading, PUBLISH_INTERVAL_MS);
});

client.on("reconnect", () => console.log("🔄 Mencoba menghubungkan ulang ke broker..."));
client.on("error", (error) => console.error("❌ MQTT error:", error.message));
client.on("close", () => console.log("🔌 Koneksi MQTT ditutup."));

process.on("SIGINT", () => {
  console.log("\nMenutup sensor simulator...");
  if (publishTimer) clearInterval(publishTimer);
  client.end(false, {}, () => process.exit(0));
});