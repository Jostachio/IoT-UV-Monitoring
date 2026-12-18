const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const INFO_PATH = path.join(__dirname, "..", "config", "contractInfo.json");

function getUVContract(useSigner = true) {
  if (!fs.existsSync(INFO_PATH)) {
    throw new Error(
      "config/contractInfo.json tidak ditemukan. Jalankan scripts/deploy.js dulu!"
    );
  }

  const info = JSON.parse(fs.readFileSync(INFO_PATH, "utf-8"));
  if (!ethers.utils.isAddress(info.address)) {
    throw new Error(`Alamat kontrak tidak valid di contractInfo.json: ${info.address}`);
  }

  const abiFilePath = path.join(__dirname, "..", info.abiPath);
  if (!fs.existsSync(abiFilePath)) {
    throw new Error(
      `ABI tidak ditemukan di ${abiFilePath}. Jalankan 'npx hardhat compile' dulu!`
    );
  }

  const artifact = JSON.parse(fs.readFileSync(abiFilePath, "utf-8"));
  const provider = new ethers.providers.JsonRpcProvider(info.networkUrl);
  const runner = useSigner ? provider.getSigner(0) : provider;
  const contract = new ethers.Contract(info.address, artifact.abi, runner);

  return { provider, contract, info };
}

module.exports = { getUVContract };