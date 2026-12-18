const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const READINGS_PATH = path.join(__dirname, "..", "data", "readings.json");

function getUvCategory(uvIndex) {
  if (uvIndex < 3) return "Low";
  if (uvIndex < 6) return "Moderate";
  if (uvIndex < 8) return "High";
  if (uvIndex < 11) return "Very High";
  return "Extreme";
}

function getUvAlert(category) {
  if (category === "High") {
    return {
      isAlert: true,
      level: "WARNING",
      message: "UV tinggi — gunakan sunscreen SPF 30+ dan kurangi paparan langsung."
    };
  }
  if (category === "Very High") {
    return {
      isAlert: true,
      level: "DANGER",
      message: "UV sangat tinggi — hindari sinar matahari langsung dan cari tempat teduh."
    };
  }
  if (category === "Extreme") {
    return {
      isAlert: true,
      level: "CRITICAL",
      message: "UV ekstrem — segera berlindung di dalam ruangan!"
    };
  }
  return {
    isAlert: false,
    level: "SAFE",
    message: "Kondisi UV aman untuk aktivitas luar ruangan."
  };
}

function computeDataHash(record) {
  // Urutan field dan tipe dibuat tetap supaya verifikasi hash nanti selalu konsisten
  const canonical = JSON.stringify({
    deviceId: String(record.deviceId),
    uvIndex: Number(record.uvIndex),
    lux: Number(record.lux),
    timestamp: String(record.timestamp),
    source: String(record.source || "simulator")
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

function readReadings() {
  try {
    if (!fs.existsSync(READINGS_PATH)) return [];
    const raw = fs.readFileSync(READINGS_PATH, "utf-8").trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("Failed reading readings.json:", err.message);
    return [];
  }
}

function saveReading(entry) {
  const dir = path.dirname(READINGS_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const readings = readReadings();
  readings.push(entry);
  const trimmed = readings.slice(-500);

  const tmpPath = `${READINGS_PATH}.tmp`;
  const content = JSON.stringify(trimmed, null, 2);
  fs.writeFileSync(tmpPath, content, "utf-8");
  try {
    fs.renameSync(tmpPath, READINGS_PATH);
  } catch {
    fs.writeFileSync(READINGS_PATH, content, "utf-8");
  }
}

module.exports = {
  READINGS_PATH,
  getUvCategory,
  getUvAlert,
  computeDataHash,
  readReadings,
  saveReading
};