# Changelog

## Unreleased

### Fixed

- TypeScript projects that installed the package got TS5097 errors ("An import path can only end with a '.ts' extension") from its source files. The build now runs `tsc` and ships `.d.ts` declarations in `dist/`, and `types` points there. TypeScript is a dev dependency; the build script that used Node's `stripTypeScriptTypes` is gone.

### Added

- `npm run typecheck` checks the source, tests and examples with `tsc`, and CI runs it. The build sets `types: []`, so stray type packages in a parent folder can't break `npm install`.

## 0.2.0

### Fixed

- `unpackBlobs` rejects non-zero padding after the payload, so a payload has exactly one valid blob encoding.
- `unpackBlobs` rejects a length that is NaN, negative, fractional or infinite. NaN used to return an empty array.
- `txGas` rejects an `executionGas` that is NaN or negative. Both used to return a wrong total without an error.
- Installed as a dependency, the package now runs under plain Node: a `prepare` script builds JavaScript into `dist/`.

### Added

- `txGas(data, executionGas, { create: true })` prices contract creation.
- `blobGas` and `GAS_PER_BLOB`.
- `packBlobsFramed` and `unpackBlobsFramed`, which carry the data length inside the blobs.
- `examples/batch-cost.ts`, which prices a batch as calldata, compressed calldata and blobs.
- The README example runs as a test.
- CI on Node 24 and 26: tests, the build, and the example.

### Documentation

- The break-even point of zero-run encoding: runs shorter than 5 zeros cost more after encoding.

## 0.1.0

- EIP-7623 transaction gas, zero-run compression and EIP-4844 blob packing.
