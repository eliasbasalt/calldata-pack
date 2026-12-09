# calldata-pack

[![ci](https://github.com/eliasbasalt/calldata-pack/actions/workflows/ci.yml/badge.svg)](https://github.com/eliasbasalt/calldata-pack/actions/workflows/ci.yml)

Small helpers for costing and packing rollup batch data. TypeScript, no dependencies, runs directly on Node 23.6+.

- `txGas(data, executionGas)` gives the total gas for a transaction under EIP-7623, including the 10 gas per token floor that Pectra added for data-heavy transactions.
- `compressZeros` / `decompressZeros` turns each run of zero bytes into `0x00` followed by a length byte. ABI-encoded batches are mostly long runs of zero padding, so this cuts calldata cost a lot for very little code. Short runs go the other way; see below.
- `packBlobs` / `unpackBlobs` lays bytes out in EIP-4844 blobs with 31 payload bytes per 32-byte field element, so every element stays below the BLS12-381 modulus. That's 126,976 usable bytes per blob.
- `blobGas(data)` gives the blob gas for posting `data` that way: 131,072 per blob, whole blobs only. Blob gas is priced by the blob base fee, not the normal base fee, so to compare it with `txGas` multiply each by its own fee first.

- `packBlobsFramed` / `unpackBlobsFramed` do the same but put the data length in the first 4 bytes, so the blobs decode without a separate header. That costs 4 bytes of capacity.

```ts
import { compressZeros, txGas, blobGas, packBlobs } from "calldata-pack";

// Two ABI words: the uint256 42, then an address left-padded with 12 zero bytes.
const batch = new Uint8Array(64);
batch[31] = 42;
batch.fill(0xab, 44);

const packed = compressZeros(batch);
console.log(txGas(batch), "->", txGas(packed));

// Cost in wei at a 1 gwei base fee and a 1 wei blob base fee.
const baseFee = 1_000_000_000n;
const blobBaseFee = 1n;
const asCalldata = BigInt(txGas(packed)) * baseFee;
const asBlobs = BigInt(txGas(new Uint8Array())) * baseFee + BigInt(blobGas(packed)) * blobBaseFee;
const blobs = packBlobs(packed);
```

## Install

Nothing is on npm yet. Install from the repo:

```sh
npm install github:eliasbasalt/calldata-pack
```

The package ships TypeScript source with no build step. Node 23.6+ runs it directly from a checkout, which is how the tests run, but Node refuses to strip types from files under `node_modules`. So as a dependency it needs a bundler or a loader that handles `.ts`, such as Vite, esbuild or `tsx`. Plain `node` fails with `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`.

## API

- `calldataTokens(data)`: EIP-2028 tokens, 1 per zero byte and 4 per non-zero byte.
- `calldataGas(data)`: the standard calldata charge, 4 gas per token.
- `txGas(data, executionGas = 0)`: 21,000 plus the larger of the standard charge with execution gas and the EIP-7623 floor of 10 gas per token. Contract creation and access lists aren't included.
- `compressZeros(data)` / `decompressZeros(packed)`: the zero-run encoding. Runs longer than 255 are split. `decompressZeros` throws on a `0x00` with no length byte or a length of zero.
- `packBlobs(data)` / `unpackBlobs(blobs, length)`: blob layout. `packBlobs` always returns at least one blob. `unpackBlobs` needs the original length because blobs don't carry one.
- `BLOB_BYTES` (131,072) and `BLOB_CAPACITY` (126,976).

## When zero-run encoding costs more

An encoded run is always two bytes: `0x00`, which is 1 token, and the length, which is non-zero and so 4 tokens. That's 5 tokens whatever the length, while a raw run of k zeros is k tokens. Runs of 1 to 4 zeros get more expensive, 5 breaks even, and anything longer saves. A 31-byte run of ABI padding drops from 31 tokens to 5.

So the encoding pays off on ABI-encoded data and sparse storage, and costs extra on dense data with scattered zero bytes, such as hashes, signatures and already-compressed payloads. Compare `calldataGas` before and after if you aren't sure.

`npm test` runs the suite with `node --test`.

MIT licensed.
