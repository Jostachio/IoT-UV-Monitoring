require("dotenv").config();
const mqtt = require("mqtt");

const BROKER_URL = process.env.MQTT_BROKER_URL || "mqtt://broker.hivemq.com";
const TOPIC = process.env.MQTT_TOPIC || "uvsense/campus/team-uv-monitoring/data";

const client = mqtt.connect(BROKER_URL, {
  connectTimeout: 10_000,
  reconnectPeriod: 2_000
});

client.on("connect", () => {
  console.log("✅ Subscriber terhubung:", BROKER_URL);
  client.subscribe(TOPIC, (error) => {
    if (error) {
      console.error("❌ Gagal subscribe:", error.message);
    } else {
      console.log("👂 Mendengarkan topic:", TOPIC);
      console.log("Jalankan `node sensor.js` di terminal lain untuk melihat pesan.");
    }
  });
});

client.on("message", (topic, message) => {
  console.log(`📥 Received dari ${topic}: ${message.toString()}`);
});

client.on("error", (error) => console.error("❌ MQTT error:", error.message));

process.on("SIGINT", () => {
  console.log("\nMenutup subscriber...");
  client.end(false, {}, () => process.exit(0));
});
