const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const Factory = await hre.ethers.getContractFactory("UVHashRegistry");
  const contract = await Factory.deploy();
  await contract.deployed();

  const configDir = path.join(__dirname, "..", "config");
  fs.mkdirSync(configDir, { recursive: true });

  const contractInfo = {
    address: contract.address,
    abiPath: "artifacts/contracts/UVHashRegistry.sol/UVHashRegistry.json",
    networkUrl: "http://127.0.0.1:8545",
    deployedAt: new Date().toISOString()
  };

  const outPath = path.join(configDir, "contractInfo.json");
  fs.writeFileSync(outPath, JSON.stringify(contractInfo, null, 2), "utf-8");

  console.log("✅ UVHashRegistry deployed to:", contract.address);
  console.log("📝 Updated config:", outPath);
}

main().catch((err) => {
  console.error("❌ Deploy failed:", err);
  process.exitCode = 1;
});