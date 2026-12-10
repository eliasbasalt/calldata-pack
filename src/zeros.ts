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

// Every 2 input bytes can expand to 255 output bytes, so a hostile batch of 1 MB decodes to
// about 127 MB. The output size is counted before anything is allocated; pass `maxLength` to
// refuse batches larger than you're willing to hold.
export function decompressZeros(packed: Uint8Array, { maxLength = Infinity } = {}): Uint8Array {
  let length = 0;
  for (let i = 0; i < packed.length; i++) {
    if (packed[i] !== 0) {
      length++;
      continue;
    }
    const run = packed[++i];
    if (run === undefined || run === 0) {
      throw new Error(`bad zero run at offset ${i - 1}`);
    }
    length += run;
  }
  if (length > maxLength) {
    throw new Error(`decompressed size ${length} exceeds maxLength ${maxLength}`);
  }
  const out = new Uint8Array(length);
  for (let i = 0, o = 0; i < packed.length; i++) {
    if (packed[i] !== 0) out[o++] = packed[i];
    else o += packed[++i];
  }
  return out;
}
