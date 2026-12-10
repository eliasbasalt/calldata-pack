import { test } from "node:test";
import assert from "node:assert/strict";
import { calldataGas, calldataTokens, compressZeros, decodeBatch, decompressZeros, encodeBatch } from "../src/index.ts";

function roundTrip(data: Uint8Array) {
  assert.deepEqual(decompressZeros(compressZeros(data)), data);
}

test("round trips edge cases", () => {
  roundTrip(new Uint8Array());
  roundTrip(Uint8Array.from([0]));
  roundTrip(Uint8Array.from([7]));
  roundTrip(new Uint8Array(255));
  roundTrip(new Uint8Array(256));
  roundTrip(new Uint8Array(1000));
  roundTrip(Uint8Array.from([0, 0, 5, 0, 9, 9, 0]));
});

test("round trips random data with zero padding", () => {
  let seed = 42;
  for (let n = 0; n < 50; n++) {
    const data = new Uint8Array(500);
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      data[i] = seed % 3 === 0 ? seed >>> 24 : 0;
    }
    roundTrip(data);
  }
});

test("long runs are split at 255", () => {
  assert.deepEqual(compressZeros(new Uint8Array(300)), Uint8Array.from([0, 255, 0, 45]));
});

test("cheaper for an ABI-encoded uint256", () => {
  const word = new Uint8Array(32);
  word[31] = 0x2a;
  const packed = compressZeros(word);
  assert.deepEqual(packed, Uint8Array.from([0, 31, 0x2a]));
  assert.ok(calldataGas(packed) < calldataGas(word));
});

test("rejects truncated or zero-length runs", () => {
  assert.throws(() => decompressZeros(Uint8Array.from([1, 0])), /bad zero run/);
  assert.throws(() => decompressZeros(Uint8Array.from([0, 0])), /bad zero run/);
});

test("runs shorter than five zeros cost more after encoding", () => {
  for (let run = 1; run <= 8; run++) {
    const data = Uint8Array.from([1, ...new Uint8Array(run), 1]);
    const before = calldataGas(data);
    const after = calldataGas(compressZeros(data));
    if (run < 5) assert.ok(after > before, `run = ${run}`);
    if (run === 5) assert.equal(after, before);
    if (run > 5) assert.ok(after < before, `run = ${run}`);
  }
});

test("encodeBatch picks the cheaper encoding and round trips", () => {
  const abi = new Uint8Array(64);
  abi[31] = 42;
  abi.fill(0xab, 44);
  const dense = Uint8Array.from({ length: 200 }, (_, i) => (i % 7 === 0 ? 0 : 1 + (i % 250)));
  for (const [data, tag] of [[abi, 0x02], [dense, 0x01], [new Uint8Array(), 0x01]] as const) {
    const encoded = encodeBatch(data);
    assert.equal(encoded[0], tag);
    assert.deepEqual(decodeBatch(encoded), data);
    const best = Math.min(calldataTokens(data), calldataTokens(compressZeros(data)));
    assert.equal(calldataTokens(encoded), best + 4);
  }
});

test("decodeBatch rejects an unknown tag", () => {
  assert.throws(() => decodeBatch(Uint8Array.from([0x03, 1, 2])), /unknown batch encoding tag 3/);
  assert.throws(() => decodeBatch(new Uint8Array()), /unknown batch encoding tag undefined/);
});
