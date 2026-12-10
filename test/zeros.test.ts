import { test } from "node:test";
import assert from "node:assert/strict";
import { calldataGas, compressZeros, decompressZeros } from "../src/index.ts";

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

test("maxLength refuses oversized output before allocating it", () => {
  const bomb = new Uint8Array(2000);
  for (let i = 0; i < bomb.length; i += 2) bomb[i + 1] = 255;
  assert.equal(decompressZeros(bomb).length, 255_000);
  assert.throws(() => decompressZeros(bomb, { maxLength: 100_000 }), /exceeds maxLength 100000/);
  assert.equal(decompressZeros(compressZeros(new Uint8Array(300)), { maxLength: 300 }).length, 300);
});
