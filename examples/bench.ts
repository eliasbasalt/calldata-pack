// Throughput of each step a batch poster runs, on an 8 MB batch of ABI-style data (one byte in
// four non-zero). Run with `node examples/bench.ts`.

import { calldataTokens, compressZeros, decompressZeros, packBlobs, unpackBlobs } from "../src/index.ts";

const SIZE = 8 * 1024 * 1024;
const batch = new Uint8Array(SIZE);
let seed = 0x2545f491;
for (let i = 0; i < SIZE; i++) {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  if ((seed >>> 0) % 4 === 0) batch[i] = (seed >>> 24) || 1;
}

function time<T>(name: string, bytes: number, run: () => T): T {
  run();
  const start = performance.now();
  const rounds = 5;
  let out!: T;
  for (let r = 0; r < rounds; r++) out = run();
  const ms = (performance.now() - start) / rounds;
  const mbps = bytes / 1024 / 1024 / (ms / 1000);
  console.log(`${name.padEnd(18)} ${ms.toFixed(1).padStart(7)} ms  ${mbps.toFixed(0).padStart(6)} MB/s`);
  return out;
}

time("calldataTokens", SIZE, () => calldataTokens(batch));
const packed = time("compressZeros", SIZE, () => compressZeros(batch));
time("decompressZeros", SIZE, () => decompressZeros(packed));
const blobs = time("packBlobs", packed.length, () => packBlobs(packed));
time("unpackBlobs", packed.length, () => unpackBlobs(blobs, packed.length));
console.log(`\n${SIZE} bytes -> ${packed.length} compressed -> ${blobs.length} blobs`);
