// EIP-4844 blobs are 4096 field elements of 32 bytes. Each element has to be below the
// BLS12-381 scalar modulus, so the simple safe layout keeps the top byte of every element zero
// and puts 31 bytes of payload in the rest.

const FIELD_ELEMENTS = 4096;
const ELEMENT_BYTES = 32;
const PAYLOAD_PER_ELEMENT = 31;

/**
 * Size of one EIP-4844 blob: 4096 field elements of 32 bytes.
 */
export const BLOB_BYTES = FIELD_ELEMENTS * ELEMENT_BYTES;
/**
 * Payload bytes per blob with the 31-bytes-per-element layout `packBlobs` uses.
 */
export const BLOB_CAPACITY = FIELD_ELEMENTS * PAYLOAD_PER_ELEMENT;
/**
 * Blob gas charged per blob, priced at the blob base fee.
 */
export const GAS_PER_BLOB = 131_072;

/**
 * Blob gas for posting `data` with packBlobs. It's charged at the blob base fee, a separate
 * market from execution gas, so compare it with txGas only after multiplying each by its fee.
 */
export function blobGas(data: Uint8Array): number {
  return Math.max(1, Math.ceil(data.length / BLOB_CAPACITY)) * GAS_PER_BLOB;
}

/**
 * Lays `data` out in blobs, 31 payload bytes per field element with a zero top byte, so every
 * element is below the BLS12-381 modulus. Always returns at least one blob.
 */
export function packBlobs(data: Uint8Array): Uint8Array[] {
  const count = Math.max(1, Math.ceil(data.length / BLOB_CAPACITY));
  const blobs: Uint8Array[] = [];
  for (let b = 0; b < count; b++) {
    const blob = new Uint8Array(BLOB_BYTES);
    const chunk = data.subarray(b * BLOB_CAPACITY, (b + 1) * BLOB_CAPACITY);
    for (let off = 0, el = 0; off < chunk.length; off += PAYLOAD_PER_ELEMENT, el++) {
      blob.set(chunk.subarray(off, off + PAYLOAD_PER_ELEMENT), el * ELEMENT_BYTES + 1);
    }
    blobs.push(blob);
  }
  return blobs;
}

/**
 * Blobs carry no length, so the caller passes the original byte count (usually from the
 * batch header posted alongside). Every byte past that length has to be zero, as packBlobs
 * leaves it. Otherwise the same payload would have many valid encodings.
 */
export function unpackBlobs(blobs: Uint8Array[], length: number): Uint8Array {
  if (!Number.isSafeInteger(length) || length < 0) {
    throw new Error(`length must be a non-negative integer, got ${length}`);
  }
  if (length > blobs.length * BLOB_CAPACITY) {
    throw new Error(`${blobs.length} blob(s) cannot hold ${length} bytes`);
  }
  const out = new Uint8Array(length);
  let written = 0;
  for (const [b, blob] of blobs.entries()) {
    if (blob.length !== BLOB_BYTES) throw new Error(`blob is ${blob.length} bytes, expected ${BLOB_BYTES}`);
    for (let el = 0; el < FIELD_ELEMENTS; el++) {
      const start = el * ELEMENT_BYTES;
      if (blob[start] !== 0) throw new Error(`field element ${el} has a non-zero top byte`);
      const take = Math.min(PAYLOAD_PER_ELEMENT, length - written);
      out.set(blob.subarray(start + 1, start + 1 + take), written);
      written += take;
      const padding = blob.subarray(start + 1 + take, start + ELEMENT_BYTES);
      if (padding.some((x) => x !== 0)) {
        throw new Error(`blob ${b}, field element ${el} has non-zero padding past byte ${length}`);
      }
    }
  }
  return out;
}

/**
 * Self-describing variant: the first 4 bytes of the payload hold the data length (big-endian),
 * for callers with no batch header to carry it.
 */
export function packBlobsFramed(data: Uint8Array): Uint8Array[] {
  const framed = new Uint8Array(4 + data.length);
  new DataView(framed.buffer).setUint32(0, data.length);
  framed.set(data, 4);
  return packBlobs(framed);
}

/**
 * Inverse of `packBlobsFramed`: reads the length from the first 4 bytes and unpacks that much.
 */
export function unpackBlobsFramed(blobs: Uint8Array[]): Uint8Array {
  const [first] = blobs;
  if (first?.length !== BLOB_BYTES) throw new Error("framed data needs at least one full blob");
  // The header sits in the first field element, after its zero top byte. unpackBlobs checks
  // that byte and everything else.
  const length = new DataView(first.buffer, first.byteOffset + 1, 4).getUint32(0);
  return unpackBlobs(blobs, 4 + length).subarray(4);
}
