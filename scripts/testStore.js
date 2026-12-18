const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const infoPath = path.join(__dirname, "..", "config", "contractInfo.json");
  if (!fs.existsSync(infoPath)) {
    throw new Error("config/contractInfo.json belum ada. Jalankan scripts/deploy.js dulu.");
  }

  const info = JSON.parse(fs.readFileSync(infoPath, "utf-8"));
  if (!hre.ethers.utils.isAddress(info.address)) {
    throw new Error(`Alamat kontrak tidak valid di contractInfo.json: ${info.address}`);
  }

  const code = await hre.ethers.provider.getCode(info.address);
  if (code === "0x") {
    throw new Error("Bytecode kosong. Pastikan hardhat node aktif & deploy ulang kontrak.");
  }

  const Factory = await hre.ethers.getContractFactory("UVHashRegistry");
  const contract = Factory.attach(info.address);

  const testDeviceId = "uv-sensor-01";
  const testHash = "f958e2604c1d348a9211fc10d2725fe64570fbc0eacd8b5dea06af7713fc57fd";

  const tx = await contract.storeData(testDeviceId, testHash);
  console.log("⏳ tx sent:", tx.hash);
  await tx.wait();
  console.log("✅ tx mined");

  const count = (await contract.getCount()).toNumber();
  console.log("📊 count:", count);

  const rec = await contract.getRecord(count - 1);
  console.log("📄 last record:", {
    deviceId: rec[0],
    dataHash: rec[1],
    timestamp: rec[2].toNumber()
  });
}

main().catch((err) => {
  console.error("❌ testStore failed:", err);
  process.exitCode = 1;
});