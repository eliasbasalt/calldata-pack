# calldata-pack

[![ci](https://github.com/eliasbasalt/calldata-pack/actions/workflows/ci.yml/badge.svg)](https://github.com/eliasbasalt/calldata-pack/actions/workflows/ci.yml)
![node 23.6+](https://img.shields.io/badge/node-23.6%2B-green)
![no dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![license MIT](https://img.shields.io/badge/license-MIT-blue)

Price and pack rollup batch data for Ethereum after Pectra. It answers the question a batch poster asks every few minutes: should this batch go out as calldata or as blobs, and in what encoding?

- **Calldata gas under EIP-7623**, including the 10-gas-per-token floor for data-heavy transactions and contract-creation pricing from EIP-3860.
- **Zero-run compression** that turns ABI padding into two bytes per run, with the break-even point documented and tested.
- **EIP-4844 blob packing** that keeps every field element below the BLS12-381 modulus, with a strict decoder that gives each payload exactly one valid encoding.

TypeScript, no dependencies, about 150 lines of source.

```ts
import { blobGas, compressZeros, packBlobs, txGas } from "calldata-pack";

// Two ABI words: the uint256 42, then an address left-padded with 12 zero bytes.
const batch = new Uint8Array(64);
batch[31] = 42;
batch.fill(0xab, 44);

const packed = compressZeros(batch);
console.log(txGas(batch), "->", txGas(packed)); // 22270 -> 21940

// Cost in wei at a 1 gwei base fee and a 1 wei blob base fee.
const baseFee = 1_000_000_000n;
const blobBaseFee = 1n;
const asCalldata = BigInt(txGas(packed)) * baseFee;
const asBlobs = BigInt(txGas(new Uint8Array())) * baseFee + BigInt(blobGas(packed)) * blobBaseFee;
const blobs = packBlobs(packed);
```

The test suite runs this example against the source, so it can't drift from the API.

## Install

Nothing is on npm yet. Install from the repository:

```sh
npm install github:eliasbasalt/calldata-pack
```

npm 12 refuses git dependencies by default, so add `--allow-git=root` or put `allow-git=root` in your `.npmrc`.

On install, a `prepare` script turns `src/` into plain JavaScript in `dist/` with Node's built-in `stripTypeScriptTypes`, because Node won't strip types from files under `node_modules`. TypeScript users get types straight from `src/`. Requires Node 23.6 or later.

## Example: pricing a batch

[`examples/batch-cost.ts`](examples/batch-cost.ts) prices one batch three ways and names the cheapest. With no arguments it uses a sample of 500 ERC-20 `transfer` calls.

```text
$ node examples/batch-cost.ts
batch 34000 bytes, 18437 after zero compression
fees: base 10 gwei, blob base 1 gwei

calldata                          821170 gas        0 blob gas  0.008212 ETH
calldata, zero-compressed         712010 gas        0 blob gas  0.007120 ETH
blobs (1), zero-compressed         21000 gas   131072 blob gas  0.000341 ETH

cheapest: blobs (1), zero-compressed
```

Pass your own batch as a hex file, and the base fee and blob base fee in gwei: `node examples/batch-cost.ts batch.hex 12 3`. When blob space is congested the answer flips. At a 0.05 gwei base fee and a 20 gwei blob base fee, zero-compressed calldata wins by a factor of about 70.

## API

### Gas

| Function | Returns |
| --- | --- |
| `calldataTokens(data)` | EIP-2028 tokens: 1 per zero byte, 4 per non-zero byte. |
| `calldataGas(data)` | The standard calldata charge, 4 gas per token. |
| `txGas(data, executionGas = 0, { create = false } = {})` | Total transaction gas after EIP-7623: 21,000 plus the larger of the standard charge with execution gas and the floor of 10 gas per token. With `create`, adds 32,000 and EIP-3860's 2 gas per 32-byte word of initcode. Throws if `executionGas` isn't a non-negative integer. Access lists aren't included. |

### Zero-run encoding

| Function | Returns |
| --- | --- |
| `compressZeros(data)` | Each run of zero bytes becomes `0x00` and a length byte. Runs longer than 255 are split. |
| `decompressZeros(packed)` | The original bytes. Throws on a `0x00` with no length byte, or a length of zero. |

### Blobs

| Item | Returns |
| --- | --- |
| `packBlobs(data)` | Blobs of 4096 field elements, 31 payload bytes each, top byte zero. Always at least one blob. |
| `unpackBlobs(blobs, length)` | The original bytes. Blobs carry no length, so the caller supplies it. Rejects a non-zero top byte, any non-zero byte past `length`, wrong-sized blobs, and a length that isn't a non-negative integer. |
| `packBlobsFramed(data)`, `unpackBlobsFramed(blobs)` | The same with the length in the first 4 bytes, for when there's no batch header to carry it. |
| `blobGas(data)` | Blob gas for posting `data` with `packBlobs`: 131,072 per blob. Priced by the blob base fee, not the normal base fee. |
| `BLOB_BYTES`, `BLOB_CAPACITY`, `GAS_PER_BLOB` | 131,072; 126,976; 131,072. |

## Test vectors

[`test-vectors.json`](test-vectors.json) holds known answers for checking another implementation, such as a batch poster written in another language: transaction gas for six cases covering the floor, the standard rate and contract creation, six zero-run encodings, and the byte layout of the first four field elements of a blob.

A test regenerates the file and fails if it drifts. [`scripts/check_vectors.py`](scripts/check_vectors.py) recomputes every value from the EIPs in plain Python, sharing no code with the package, and CI runs it.

## When zero-run encoding costs more

An encoded run is always two bytes: `0x00`, which is 1 token, and a non-zero length byte, which is 4. That's 5 tokens whatever the length, while a raw run of k zeros costs k tokens. So runs of 1 to 4 zeros get more expensive, 5 breaks even, and anything longer saves. A 31-byte run of ABI padding drops from 31 tokens to 5.

The encoding pays off on ABI-encoded data and sparse storage, and costs extra on dense data with scattered zero bytes, such as hashes, signatures and already-compressed payloads. If you aren't sure, compare `calldataGas` before and after. A test pins the break-even point.

## Why the blob decoder is strict

A blob can hold the same payload with different bytes in the padding after it. If the decoder ignored those bytes, a single batch would have many valid encodings, and anything that hashes or signs blobs would see different values for the same data. `unpackBlobs` rejects any non-zero byte that `packBlobs` would have left as zero, so each payload has exactly one encoding.

## Changelog and license

See [CHANGELOG.md](CHANGELOG.md). MIT licensed.
