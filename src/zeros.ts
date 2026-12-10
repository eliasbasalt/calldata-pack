// Zero-run encoding. Batches are full of zero padding (ABI words, empty storage slots), and a
// zero byte still costs gas, so each run of zeros becomes 0x00 followed by its length (1-255).
// Non-zero bytes pass through unchanged.

export function compressZeros(data: Uint8Array): Uint8Array {
  // The worst case is a lone zero between non-zero bytes: 2 input bytes become 3, so the output
  // never exceeds 1.5 times the input.
  const out = new Uint8Array(data.length + Math.ceil(data.length / 2));
  let o = 0;
  let i = 0;
  while (i < data.length) {
    if (data[i] !== 0) {
      out[o++] = data[i++];
      continue;
    }
    let run = 0;
    while (i < data.length && data[i] === 0 && run < 255) {
      run++;
      i++;
    }
    out[o++] = 0;
    out[o++] = run;
  }
  return out.slice(0, o);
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
