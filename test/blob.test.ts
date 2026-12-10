import { test } from "node:test";
import assert from "node:assert/strict";
import { BLOB_BYTES, BLOB_CAPACITY, GAS_PER_BLOB, blobGas, packBlobs, packBlobsFramed, unpackBlobs, unpackBlobsFramed } from "../src/index.ts";

function bytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (i * 7 + 3) & 0xff;
  return out;
}

test("capacity", () => {
  assert.equal(BLOB_BYTES, 131_072);
  assert.equal(BLOB_CAPACITY, 126_976);
});

test("round trips across blob boundaries", () => {
  for (const n of [0, 1, 31, 32, BLOB_CAPACITY - 1, BLOB_CAPACITY, BLOB_CAPACITY + 1, 3 * BLOB_CAPACITY]) {
    const data = bytes(n);
    const blobs = packBlobs(data);
    assert.equal(blobs.length, Math.max(1, Math.ceil(n / BLOB_CAPACITY)), `n = ${n}`);
    assert.deepEqual(unpackBlobs(blobs, n), data);
  }
});

test("every field element keeps a zero top byte", () => {
  const [blob] = packBlobs(new Uint8Array(BLOB_CAPACITY).fill(0xff));
  for (let el = 0; el < 4096; el++) assert.equal(blob[el * 32], 0);
});

test("rejects malformed input", () => {
  const [blob] = packBlobs(bytes(100));
  assert.throws(() => unpackBlobs([blob], BLOB_CAPACITY + 1), /cannot hold/);
  assert.throws(() => unpackBlobs([blob.subarray(1)], 10), /expected/);
  const bad = blob.slice();
  bad[32] = 1;
  assert.throws(() => unpackBlobs([bad], 100), /non-zero top byte/);
});

test("rejects a length that isn't a non-negative integer", () => {
  const blobs = packBlobs(bytes(100));
  for (const length of [NaN, -1, 1.5, Infinity]) {
    assert.throws(() => unpackBlobs(blobs, length), /length must be a non-negative integer/, `length = ${length}`);
  }
});

test("rejects non-zero padding, so each payload has exactly one encoding", () => {
  const data = bytes(40);
  const [blob] = packBlobs(data);
  const inLastElement = blob.slice();
  inLastElement[32 + 1 + 9] = 1;
  assert.throws(() => unpackBlobs([inLastElement], 40), /non-zero padding/);
  const inUnusedElement = blob.slice();
  inUnusedElement[5 * 32 + 3] = 1;
  assert.throws(() => unpackBlobs([inUnusedElement], 40), /non-zero padding/);
  const extra = new Uint8Array(BLOB_BYTES);
  extra[100] = 1;
  assert.throws(() => unpackBlobs([blob, extra], 40), /non-zero padding/);
  assert.deepEqual(unpackBlobs([blob, new Uint8Array(BLOB_BYTES)], 40), data);
});

test("blob gas follows the number of blobs packBlobs produces", () => {
  for (const n of [0, 1, BLOB_CAPACITY, BLOB_CAPACITY + 1, 3 * BLOB_CAPACITY]) {
    const data = bytes(n);
    assert.equal(blobGas(data), packBlobs(data).length * GAS_PER_BLOB, `n = ${n}`);
  }
  assert.equal(blobGas(bytes(BLOB_CAPACITY + 1)), 262_144);
});

test("framed blobs carry their own length", () => {
  for (const n of [0, 1, BLOB_CAPACITY - 4, BLOB_CAPACITY - 3, 2 * BLOB_CAPACITY]) {
    const data = bytes(n);
    const blobs = packBlobsFramed(data);
    assert.equal(blobs.length, Math.max(1, Math.ceil((n + 4) / BLOB_CAPACITY)), `n = ${n}`);
    assert.deepEqual(unpackBlobsFramed(blobs), data);
  }
});

test("framed unpack rejects a length the blobs can't hold", () => {
  const [blob] = packBlobsFramed(bytes(10));
  blob[1] = 0xff;
  assert.throws(() => unpackBlobsFramed([blob]), /cannot hold/);
});

test("framed blob gas counts the header", () => {
  for (const n of [0, BLOB_CAPACITY - 5, BLOB_CAPACITY - 4, BLOB_CAPACITY - 2, BLOB_CAPACITY]) {
    const data = bytes(n);
    assert.equal(blobGas(data, { framed: true }), packBlobsFramed(data).length * GAS_PER_BLOB, `n = ${n}`);
  }
  assert.equal(blobGas(bytes(BLOB_CAPACITY - 2)), GAS_PER_BLOB);
  assert.equal(blobGas(bytes(BLOB_CAPACITY - 2), { framed: true }), 2 * GAS_PER_BLOB);
});
