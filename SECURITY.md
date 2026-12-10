# Security

## Reporting a problem

Please report a wrong gas figure, a decoder that accepts data it should reject, or a crash on hostile input through GitHub's private vulnerability reporting: the **Report a vulnerability** button on the [Security tab](https://github.com/eliasbasalt/calldata-pack/security). That keeps the details private until a fix is out. Ordinary bugs can go in the issue tracker.

## What the package claims

- **Blob decoding has one valid encoding per payload.** `unpackBlobs` rejects a non-zero top byte in any field element and any non-zero byte past the payload, so flipped padding can't produce a second blob that decodes to the same batch.
- **Decoders reject what they can't read.** `unpackBlobs` throws on wrong-sized blobs and on a length that isn't a non-negative integer. `decompressZeros` throws on a truncated or zero-length run.
- **Gas figures follow EIP-7623 and EIP-3860.** The tests pin the standard rate, the floor and contract creation, and `txGas` throws on an `executionGas` that isn't a non-negative integer instead of returning a wrong total.

## What it doesn't claim

- **Bounded output from `decompressZeros`.** Two input bytes can expand to 255, so a 1 MB hostile input decodes to about 127 MB. Limit input size before decoding untrusted batches.
- **Fee prediction.** The functions count gas. Base fees and blob base fees come from the chain and are up to you.
- **Anything about KZG commitments.** Blobs are laid out so every field element is valid, but commitments and proofs are out of scope.
