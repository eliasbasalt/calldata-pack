import { calldataTokens } from "./gas.ts";

// Zero-run encoding. Batches are full of zero padding (ABI words, empty storage slots), and a
// zero byte still costs gas, so each run of zeros becomes 0x00 followed by its length (1-255).
// Non-zero bytes pass through unchanged.

export function compressZeros(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < data.length) {
    if (data[i] !== 0) {
      out.push(data[i++]);
      continue;
    }
    let run = 0;
    while (i < data.length && data[i] === 0 && run < 255) {
      run++;
      i++;
    }
    out.push(0, run);
  }
  return Uint8Array.from(out);
}

export function decompressZeros(packed: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < packed.length; i++) {
    if (packed[i] !== 0) {
      out.push(packed[i]);
      continue;
    }
    const run = packed[++i];
    if (run === undefined || run === 0) {
      throw new Error(`bad zero run at offset ${i - 1}`);
    }
    for (let k = 0; k < run; k++) out.push(0);
  }
  return Uint8Array.from(out);
}

// Zero-run encoding costs more than it saves on dense data, so a batch poster wants whichever of
// raw and compressed is cheaper, and the decoder needs to know which it got. The first byte says:
// 0x01 raw, 0x02 zero-compressed. Both tags are non-zero, so the tag costs 4 tokens either way.
const RAW = 0x01;
const COMPRESSED = 0x02;

export function encodeBatch(data: Uint8Array): Uint8Array {
  const packed = compressZeros(data);
  const useCompressed = calldataTokens(packed) < calldataTokens(data);
  const body = useCompressed ? packed : data;
  const out = new Uint8Array(1 + body.length);
  out[0] = useCompressed ? COMPRESSED : RAW;
  out.set(body, 1);
  return out;
}

export function decodeBatch(encoded: Uint8Array): Uint8Array {
  const body = encoded.subarray(1);
  if (encoded[0] === RAW) return body.slice();
  if (encoded[0] === COMPRESSED) return decompressZeros(body);
  throw new Error(`unknown batch encoding tag ${encoded[0]}`);
}
