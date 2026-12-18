const { getUVContract } = require("../src/contractClient");

async function main() {
  const { provider, contract } = getUVContract(false);
  const network = await provider.getNetwork();
  const blockNumber = await provider.getBlockNumber();
  const code = await provider.getCode(contract.address);

  console.log("🌐 chainId:", network.chainId);
  console.log("Contract:", contract.address);
  console.log("Code length:", code.length);
  console.log("🧱 Block:", blockNumber);

  if (code === "0x") {
    console.log("❌ Bytecode kosong. Pastikan npx hardhat node aktif & sudah deploy.");
    return;
  }

  const count = (await contract.getCount()).toNumber();
  console.log("📊 getCount():", count);

  if (count > 0) {
    const lastIdx = count - 1;
    const rec = await contract.getRecord(lastIdx);
    console.log(`📦 getRecord(${lastIdx}):`, {
      deviceId: rec[0],
      dataHash: rec[1],
      blockTimestamp: new Date(rec[2].toNumber() * 1000).toLocaleString("id-ID")
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});