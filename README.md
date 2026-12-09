# calldata-pack

[![ci](https://github.com/eliasbasalt/calldata-pack/actions/workflows/ci.yml/badge.svg)](https://github.com/eliasbasalt/calldata-pack/actions/workflows/ci.yml)

Small helpers for costing and packing rollup batch data. TypeScript, no dependencies, runs directly on Node 23.6+.

- `txGas(data, executionGas)` gives the total gas for a transaction under EIP-7623, including the 10 gas per token floor that Pectra added for data-heavy transactions.
- `compressZeros` / `decompressZeros` turns each run of zero bytes into `0x00` followed by a length byte. ABI-encoded batches are mostly zero padding, so this alone cuts calldata cost a lot for very little code.
- `packBlobs` / `unpackBlobs` lays bytes out in EIP-4844 blobs with 31 payload bytes per 32-byte field element, so every element stays below the BLS12-381 modulus. That's 126,976 usable bytes per blob. `unpackBlobs` takes the original length and rejects any non-zero byte past it, so a payload has exactly one valid blob encoding.

```ts
import { compressZeros, txGas, packBlobs } from "calldata-pack";

const packed = compressZeros(batch);
console.log(txGas(batch), "->", txGas(packed));
const blobs = packBlobs(packed);
```

Install from the repo with `npm install github:eliasbasalt/calldata-pack`. npm 12 refuses git dependencies by default, so add `--allow-git=root` there, or put `allow-git=root` in your `.npmrc`. The `prepare` script turns `src/` into plain JavaScript in `dist/` with Node's built-in `stripTypeScriptTypes`, because Node refuses to strip types from files under `node_modules`. TypeScript users still get types from `src/`.

`npm test` runs the suite with `node --test`.

MIT licensed.
