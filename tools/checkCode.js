const { getUVContract } = require("../src/contractClient");

async function main() {
  const { provider, contract } = getUVContract(false);
  const code = await provider.getCode(contract.address);

  console.log("Contract:", contract.address);
  console.log("Code length:", code.length);
  console.log(
    code === "0x"
      ? "❌ Tidak ada contract di alamat ini (jalankan deploy.js lagi!)"
      : "✅ Contract bytecode exists"
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});