import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { compressZeros, packBlobs, txGas } from "../src/index.ts";

// Known answers for checking another implementation. This test regenerates them and fails if
// test-vectors.json drifts; scripts/check_vectors.py recomputes them from the EIPs in Python.

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
const bytes = (h: string) => Uint8Array.from(Buffer.from(h, "hex"));

function vectors() {
  const abiWord = "00".repeat(31) + "2a";
  const txs = [
    { data: "", executionGas: 0, create: false },
    { data: "00".repeat(10) + "ff".repeat(10), executionGas: 0, create: false },
    { data: "ff".repeat(1000), executionGas: 0, create: false },
    { data: "ff".repeat(100), executionGas: 50000, create: false },
    { data: "60".repeat(100), executionGas: 0, create: true },
    { data: abiWord + abiWord, executionGas: 21000, create: false },
  ].map((t) => ({ ...t, gas: txGas(bytes(t.data), t.executionGas, { create: t.create }) }));
  const zeroRuns = ["", "00", "0102", "00000000000500", "00".repeat(300) + "07", abiWord].map((input) => ({
    input,
    output: hex(compressZeros(bytes(input))),
  }));
  const payload = Array.from({ length: 70 }, (_, i) => (i + 1).toString(16).padStart(2, "0")).join("");
  const [blob] = packBlobs(bytes(payload));
  const blobPrefix = { payload, firstElements: hex(blob.subarray(0, 4 * 32)) };
  return { txs, zeroRuns, blobPrefix };
}

test("test vectors file matches the implementation", () => {
  const expected = JSON.stringify(vectors(), null, 2) + "\n";
  const path = new URL("../test-vectors.json", import.meta.url);
  if (process.env.WRITE_VECTORS) {
    writeFileSync(path, expected);
    return;
  }
  assert.equal(readFileSync(path, "utf8").replace(/\r\n/g, "\n"), expected, "regenerate with WRITE_VECTORS=1 npm test");
});
