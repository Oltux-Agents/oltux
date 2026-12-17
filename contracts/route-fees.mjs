// Routes $OLTUX creator fees to OltuxFeeBurner and binds it. Must be signed by the current creator fee recipient.
// The key is entered in the Windows key prompt, never on the command line.
//   node oltux/contracts/route-fees.mjs
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, defineChain, formatEther, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const TOKEN = "0xdc8c1a108b8263325440faec71edddf521649834";
const BURNER = "0xf02e6dca6c345eb95f71e84616141a11c8caea28";
const FACTORY = "0x134216dE473810945cD63d6c874e7a5c42E64ced";

const chain = defineChain({
  id: 4663,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.mainnet.chain.robinhood.com"] } },
});
const pub = createPublicClient({ chain, transport: http() });

const factoryAbi = parseAbi([
  "struct L { address token; address curve; address deployer; address creatorFeeRecipient; address pairToken; uint256 graduationThreshold; uint24 poolFee; int24 tickSpacing; uint16 creatorTaxBps; bool buybackEnabled; uint8 phase; uint256 sweptQuote; uint256 sweptTokens; uint256 sweptAt; bool exists; }",
  "function getLaunchedToken(address) view returns (L)",
  "function transferCreatorFeeRecipient(address token, address newRecipient)",
]);
const burnerAbi = parseAbi(["function bind(address token_)", "function token() view returns (address)"]);

const recipient = async () => (await pub.readContract({ address: FACTORY, abi: factoryAbi, functionName: "getLaunchedToken", args: [TOKEN] })).creatorFeeRecipient;
const bound = async () => (await pub.readContract({ address: BURNER, abi: burnerAbi, functionName: "token" })).toLowerCase() === TOKEN;

function promptKey() {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-Sta", "-ExecutionPolicy", "Bypass", "-File", path.join(ROOT, "pons-preflight", "key-prompt.ps1"), "-ProjectTitle", "OLTUX fee routing", "-SummaryLine", "Key of the wallet that launched $OLTUX (current creator fee recipient)"],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    const chunks = [];
    child.stdout.on("data", (d) => chunks.push(d));
    child.on("close", (code) => {
      if (code !== 0 || !chunks.length) return reject(new Error("Cancelled in key prompt."));
      const key = Buffer.concat(chunks).toString("utf8").trim();
      chunks.forEach((b) => b.fill(0));
      resolve(key.startsWith("0x") ? key : `0x${key}`);
    });
  });
}

let current = await recipient();
console.log(`Creator fee recipient now: ${current}`);
if (await bound()) {
  console.log("Burner already bound. Nothing to do.");
  process.exit(0);
}

let pk = await promptKey();
const account = privateKeyToAccount(pk);
pk = "";
const wallet = createWalletClient({ account, chain, transport: http() });
console.log(`Signer ${account.address}, balance ${formatEther(await pub.getBalance({ address: account.address }))} ETH`);

if (current.toLowerCase() !== BURNER) {
  if (account.address.toLowerCase() !== current.toLowerCase()) throw new Error(`This key is ${account.address}, but only ${current} can move the fees.`);
  await pub.simulateContract({ account, address: FACTORY, abi: factoryAbi, functionName: "transferCreatorFeeRecipient", args: [TOKEN, BURNER] });
  const tx1 = await wallet.writeContract({ address: FACTORY, abi: factoryAbi, functionName: "transferCreatorFeeRecipient", args: [TOKEN, BURNER] });
  await pub.waitForTransactionReceipt({ hash: tx1 });
  current = await recipient();
  console.log(`[OK] transferCreatorFeeRecipient tx ${tx1} -> recipient ${current}`);
  if (current.toLowerCase() !== BURNER) throw new Error("Recipient did not change; not binding.");
}

if (!(await bound())) {
  await pub.simulateContract({ account, address: BURNER, abi: burnerAbi, functionName: "bind", args: [TOKEN] });
  const tx2 = await wallet.writeContract({ address: BURNER, abi: burnerAbi, functionName: "bind", args: [TOKEN] });
  await pub.waitForTransactionReceipt({ hash: tx2 });
  console.log(`[OK] bind tx ${tx2}`);
}

console.log(`Bound: ${await bound()}`);
