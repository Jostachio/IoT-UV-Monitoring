require("dotenv").config();
const mqtt = require("mqtt");

// Broker publik mengikuti contoh simulasi di materi kelas.
// Ubah MQTT_BROKER_URL di .env menjadi mqtt://localhost:1883 jika memakai Mosquitto lokal.
const BROKER_URL = process.env.MQTT_BROKER_URL || "mqtt://broker.hivemq.com";
const TOPIC = process.env.MQTT_TOPIC || "uvsense/campus/team-uv-monitoring/data";
const DEVICE_ID = process.env.DEVICE_ID || "uv-sensor-simulator-01";
const PUBLISH_INTERVAL_MS = Number(process.env.PUBLISH_INTERVAL_MS || 5000);

const client = mqtt.connect(BROKER_URL, {
  connectTimeout: 10_000,
  reconnectPeriod: 2_000
});
let publishTimer = null;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function simulateSensorData() {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;

  // Data simulasi: nilai UV cenderung naik menjelang tengah hari dan turun sore hari.
  // Ini bukan pengukuran cuaca sungguhan dan bukan model ilmiah untuk kalibrasi sensor.
  const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const cloudFactor = 0.70 + Math.random() * 0.30;
  const uvIndex = Number(clamp(daylight * 11.5 * cloudFactor + (Math.random() - 0.5) * 0.8, 0, 12).toFixed(1));
  const lux = Math.round(clamp(daylight * 75_000 * cloudFactor + (Math.random() - 0.5) * 5_000, 0, 100_000));

  return {
    deviceId: DEVICE_ID,
    uvIndex,
    lux,
    timestamp: now.toISOString(),
    source: "simulator"
  };
}

client.on("connect", () => {
  console.log("✅ Sensor terhubung ke MQTT broker:", BROKER_URL);
  console.log("📡 Topic:", TOPIC);
  console.log(`⏱️ Mengirim data setiap ${PUBLISH_INTERVAL_MS} ms. Tekan Ctrl+C untuk berhenti.`);

  const publishReading = () => {
    const payload = simulateSensorData();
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
