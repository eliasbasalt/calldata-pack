import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BLOB_BYTES,
  BLOB_CAPACITY,
  compressZeros,
  decompressZeros,
  packBlobs,
  packBlobsFramed,
  unpackBlobs,
  unpackBlobsFramed,
} from "../src/index.ts";

// The full path a batch takes: compress, pack into blobs, unpack, decompress. Each piece has its
// own tests; this one runs them together on sizes around the blob boundaries, where the pieces
// disagree if they disagree anywhere.

function sparseBatch(length: number, seed: number): Uint8Array {
  const out = new Uint8Array(length);
  let s = seed >>> 0 || 1;
  for (let i = 0; i < length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    if (s % 4 === 0) out[i] = (s >>> 24) || 1;
  }
  return out;
}

const lengths = [0, 1, 31, 32, 1_000, BLOB_CAPACITY - 5, BLOB_CAPACITY - 4, BLOB_CAPACITY, BLOB_CAPACITY + 1];

test("batches survive the round trip through framed blobs", () => {
  for (const [k, n] of lengths.entries()) {
    const batch = sparseBatch(n, 0x9e37 + k);
    const blobs = packBlobsFramed(compressZeros(batch));
    for (const blob of blobs) assert.equal(blob.length, BLOB_BYTES);
    assert.deepEqual(decompressZeros(unpackBlobsFramed(blobs)), batch, `n = ${n}`);
  }
});

test("incompressible data that exactly fills its blobs round trips without framing", () => {
  for (const n of [BLOB_CAPACITY, 2 * BLOB_CAPACITY]) {
    const data = Uint8Array.from({ length: n }, (_, i) => (i % 255) + 1);
    const blobs = packBlobs(data);
    assert.equal(blobs.length, n / BLOB_CAPACITY);
    assert.deepEqual(unpackBlobs(blobs, n), data);
  }
});

test("a flipped padding byte in a framed batch is caught", () => {
  const batch = sparseBatch(5_000, 7);
  const blobs = packBlobsFramed(compressZeros(batch));
  const tampered = blobs.map((b) => b.slice());
  tampered[0][BLOB_BYTES - 1] = 1;
  assert.throws(() => unpackBlobsFramed(tampered), /non-zero padding/);
});
