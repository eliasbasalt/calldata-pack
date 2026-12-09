# calldata-pack

[![ci](https://github.com/eliasbasalt/calldata-pack/actions/workflows/ci.yml/badge.svg)](https://github.com/eliasbasalt/calldata-pack/actions/workflows/ci.yml)

Small helpers for costing and packing rollup batch data. TypeScript, no dependencies, runs directly on Node 23.6+.

- `txGas(data, executionGas, { create })` gives the total gas for a transaction under EIP-7623, including the 10 gas per token floor that Pectra added for data-heavy transactions. Pass `create: true` when the data is initcode for a contract deployment, which adds 32,000 gas and EIP-3860's 2 gas per 32-byte word.
- `compressZeros` / `decompressZeros` turns each run of zero bytes into `0x00` followed by a length byte. ABI-encoded batches are mostly zero padding, so this alone cuts calldata cost a lot for very little code.
- `packBlobs` / `unpackBlobs` lays bytes out in EIP-4844 blobs with 31 payload bytes per 32-byte field element, so every element stays below the BLS12-381 modulus. That's 126,976 usable bytes per blob. `unpackBlobs` takes the original length and rejects any non-zero byte past it, so a payload has exactly one valid blob encoding.

- `packBlobs` / `unpackBlobs` lays bytes out in EIP-4844 blobs with 31 payload bytes per 32-byte field element, so every element stays below the BLS12-381 modulus. That's 126,976 usable bytes per blob.
- `blobGas(data)` gives the blob gas for posting `data` that way: 131,072 per blob, whole blobs only. Blob gas is priced by the blob base fee, not the normal base fee, so to compare it with `txGas` multiply each by its own fee first.

- `packBlobsFramed` / `unpackBlobsFramed` do the same but put the data length in the first 4 bytes, so the blobs decode without a separate header. That costs 4 bytes of capacity.

```ts
import { compressZeros, txGas, blobGas, packBlobs } from "calldata-pack";

const packed = compressZeros(batch);
console.log(txGas(batch), "->", txGas(packed));

// wei, given the current base fee and blob base fee
const asCalldata = BigInt(txGas(packed)) * baseFee;
const asBlobs = BigInt(txGas(new Uint8Array())) * baseFee + BigInt(blobGas(packed)) * blobBaseFee;
const blobs = packBlobs(packed);
```

Install from the repo with `npm install github:eliasbasalt/calldata-pack`. npm 12 refuses git dependencies by default, so add `--allow-git=root` there, or put `allow-git=root` in your `.npmrc`. The `prepare` script turns `src/` into plain JavaScript in `dist/` with Node's built-in `stripTypeScriptTypes`, because Node refuses to strip types from files under `node_modules`. TypeScript users still get types from `src/`.

`npm test` runs the suite with `node --test`.

MIT licensed.
