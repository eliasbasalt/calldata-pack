# An independent check of test-vectors.json, written from EIP-2028, EIP-7623, EIP-3860, EIP-4844
# and the README's description of the zero-run format, not from the TypeScript source. Run with
# `python3 scripts/check_vectors.py test-vectors.json`.

import json
import math
import sys

v = json.load(open(sys.argv[1]))


def tokens(data):
    return sum(1 if b == 0 else 4 for b in data)


def tx_gas(data, execution_gas, create):
    standard = 4 * tokens(data) + execution_gas
    if create:
        standard += 32000 + 2 * math.ceil(len(data) / 32)
    return 21000 + max(standard, 10 * tokens(data))


def compress(data):
    out, i = bytearray(), 0
    while i < len(data):
        if data[i]:
            out.append(data[i])
            i += 1
            continue
        run = 0
        while i < len(data) and data[i] == 0 and run < 255:
            run, i = run + 1, i + 1
        out += bytes([0, run])
    return bytes(out)


for t in v["txs"]:
    assert tx_gas(bytes.fromhex(t["data"]), t["executionGas"], t["create"]) == t["gas"], t

for z in v["zeroRuns"]:
    assert compress(bytes.fromhex(z["input"])).hex() == z["output"], z

payload = bytes.fromhex(v["blobPrefix"]["payload"])
elements = b"".join(b"\0" + payload[k : k + 31].ljust(31, b"\0") for k in range(0, 4 * 31, 31))
assert elements.hex() == v["blobPrefix"]["firstElements"]

print(f"{len(v['txs'])} gas figures, {len(v['zeroRuns'])} zero-run encodings and the blob layout all match")
