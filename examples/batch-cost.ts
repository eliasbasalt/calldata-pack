// Prices one rollup batch three ways (raw calldata, zero-compressed calldata, blobs) and says
// which is cheapest at the given fees.
//
//   node examples/batch-cost.ts                      a sample batch of 500 ERC-20 transfers
//   node examples/batch-cost.ts batch.hex            your own batch, as hex
//   node examples/batch-cost.ts batch.hex 12 3       base fee 12 gwei, blob base fee 3 gwei
//
// Fees default to 10 gwei and 1 gwei.

import { readFileSync } from "node:fs";
import { blobGas, compressZeros, packBlobsFramed, txGas, unpackBlobsFramed } from "../src/index.ts";

const GWEI = 1_000_000_000n;

function sampleBatch(transfers: number): Uint8Array {
  // transfer(address,uint256): a 4-byte selector, then two 32-byte ABI words.
  const out = new Uint8Array(transfers * 68);
  let seed = 0x2545f491;
  for (let i = 0; i < transfers; i++) {
    const call = out.subarray(i * 68, (i + 1) * 68);
    call.set([0xa9, 0x05, 0x9c, 0xbb]);
    for (let b = 16; b < 36; b++) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      call[b] = seed >>> 24;
    }
    const amount = BigInt(1 + (i % 97)) * 10n ** 18n;
    for (let b = 0; b < 32; b++) call[67 - b] = Number((amount >> BigInt(8 * b)) & 0xffn);
  }
  return out;
}

function fromHex(text: string): Uint8Array {
  const hex = text.trim().replace(/^0x/, "");
  if (hex.length % 2 !== 0 || /[^0-9a-f]/i.test(hex)) throw new Error("batch file must be hex");
  return Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));
}

function gweiToWei(text: string, name: string): bigint {
  const gwei = Number(text);
  if (text.trim() === "" || !Number.isFinite(gwei) || gwei < 0) {
    console.error(`${name} must be a non-negative number of gwei, got "${text}"`);
    process.exit(2);
  }
  return BigInt(Math.round(gwei * 1e9));
}

const [file, baseGwei = "10", blobGwei = "1"] = process.argv.slice(2);
const batch = file ? fromHex(readFileSync(file, "utf8")) : sampleBatch(500);
const baseFee = gweiToWei(baseGwei, "base fee");
const blobBaseFee = gweiToWei(blobGwei, "blob base fee");

const packed = compressZeros(batch);
const blobs = packBlobsFramed(packed);
if (unpackBlobsFramed(blobs).length !== packed.length) throw new Error("blob round trip failed");

const options = [
  { name: "calldata", gas: txGas(batch), blobGas: 0 },
  { name: "calldata, zero-compressed", gas: txGas(packed), blobGas: 0 },
  { name: `blobs (${blobs.length}), zero-compressed`, gas: txGas(new Uint8Array()), blobGas: blobGas(packed) },
].map((o) => ({ ...o, wei: BigInt(o.gas) * baseFee + BigInt(o.blobGas) * blobBaseFee }));

const eth = (wei: bigint) => (Number(wei / GWEI) / 1e9).toFixed(6);
console.log(`batch ${batch.length} bytes, ${packed.length} after zero compression`);
console.log(`fees: base ${baseGwei} gwei, blob base ${blobGwei} gwei\n`);
for (const o of options) {
  console.log(`${o.name.padEnd(30)} ${String(o.gas).padStart(9)} gas  ${String(o.blobGas).padStart(7)} blob gas  ${eth(o.wei)} ETH`);
}
const best = options.reduce((a, b) => (b.wei < a.wei ? b : a));
console.log(`\ncheapest: ${best.name}`);
