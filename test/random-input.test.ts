import { test } from "node:test";
import assert from "node:assert/strict";
import { BLOB_BYTES, compressZeros, decompressZeros, packBlobs, unpackBlobs } from "../src/index.ts";

// Decoders see data from other people. For random input they have to either reject it with a
// clear error or return bytes that re-encode consistently; anything else is a bug.

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>>= 0);
  };
}

test("decompressZeros on random input rejects or round trips", () => {
  const next = rng(0xc0ffee);
  let accepted = 0;
  for (let round = 0; round < 5_000; round++) {
    const packed = Uint8Array.from({ length: next() % 64 }, () => (next() % 3 === 0 ? 0 : next() & 0xff));
    let out: Uint8Array;
    try {
      out = decompressZeros(packed);
    } catch (e) {
      assert.match((e as Error).message, /bad zero run/, `round ${round}`);
      continue;
    }
    accepted++;
    assert.deepEqual(decompressZeros(compressZeros(out)), out, `round ${round}`);
  }
  assert.ok(accepted > 100, `only ${accepted} inputs decoded`);
});

test("unpackBlobs on a randomly corrupted blob rejects or returns the original", () => {
  const next = rng(0xbeef);
  const data = Uint8Array.from({ length: 5_000 }, () => next() & 0xff);
  const [blob] = packBlobs(data);
  for (let round = 0; round < 2_000; round++) {
    const corrupted = blob.slice();
    const at = next() % BLOB_BYTES;
    corrupted[at] ^= 1 + (next() % 255);
    try {
      const out = unpackBlobs([corrupted], data.length);
      // A flip inside the payload is undetectable here; it must show up in the output.
      assert.notDeepEqual(out, data, `round ${round}, byte ${at}`);
    } catch (e) {
      assert.match((e as Error).message, /non-zero (top byte|padding)/, `round ${round}, byte ${at}`);
    }
  }
});
