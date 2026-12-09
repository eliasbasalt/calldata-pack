import { test } from "node:test";
import assert from "node:assert/strict";
import { calldataGas, calldataTokens, txGas } from "../src/index.ts";

test("tokens and pre-Pectra calldata gas", () => {
  const data = Uint8Array.from([0, 0, 1, 0xff]);
  assert.equal(calldataTokens(data), 10);
  assert.equal(calldataGas(data), 40);
});

test("empty transaction costs the base fee", () => {
  assert.equal(txGas(new Uint8Array()), 21_000);
});

test("data-only transaction pays the floor", () => {
  const data = new Uint8Array(1000).fill(1);
  assert.equal(txGas(data), 21_000 + 4000 * 10);
});

test("execution-heavy transaction pays the standard rate", () => {
  const data = new Uint8Array(100).fill(1);
  assert.equal(txGas(data, 50_000), 21_000 + 400 * 4 + 50_000);
});

test("rejects execution gas that isn't a non-negative integer", () => {
  for (const executionGas of [NaN, -1, 1.5, Infinity]) {
    assert.throws(() => txGas(new Uint8Array(10), executionGas), /executionGas must be a non-negative integer/, `${executionGas}`);
  }
});
