const { getUVContract } = require("../src/contractClient");

const { contract } = getUVContract(false);
const sigs = contract.interface.fragments
  .filter((f) => f.type === "function" && f.name === "storeData")
  .map((f) => f.format());

console.log("storeData signatures:");
console.log(sigs.join("\n"));