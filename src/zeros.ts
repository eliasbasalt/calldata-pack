// Zero-run encoding. Batches are full of zero padding (ABI words, empty storage slots), and a
// zero byte still costs gas, so each run of zeros becomes 0x00 followed by its length (1-255).
// Non-zero bytes pass through unchanged.

/**
 * Encodes every run of zero bytes as `0x00` and its length (1-255); other bytes pass through.
 * Runs longer than 255 are split. See the README for when this costs more than it saves.
 */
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

/**
 * Inverse of `compressZeros`. Throws on a `0x00` with no length byte or a length of zero.
 */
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
