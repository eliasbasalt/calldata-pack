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

test("contract creation adds the create charge and initcode words", () => {
  const initcode = new Uint8Array(100).fill(1);
  assert.equal(txGas(initcode, 0, { create: true }), 21_000 + 400 * 4 + 32_000 + 4 * 2);
});

test("a large create can still hit the floor", () => {
  const initcode = new Uint8Array(20_000).fill(1);
  assert.equal(txGas(initcode, 0, { create: true }), 21_000 + 80_000 * 10);
});

test("access list entries add to the standard side only", () => {
  const data = new Uint8Array(100).fill(1);
  const accessList = { addresses: 2, storageKeys: 3 };
  assert.equal(txGas(data, 0, { accessList }), 21_000 + Math.max(400 * 4 + 2 * 2_400 + 3 * 1_900, 400 * 10));
  const heavy = new Uint8Array(10_000).fill(1);
  assert.equal(txGas(heavy, 0, { accessList }), 21_000 + 40_000 * 10);
});

test("rejects a negative or fractional access list size", () => {
  assert.throws(() => txGas(new Uint8Array(), 0, { accessList: { addresses: -1, storageKeys: 0 } }), /accessList.addresses/);
  assert.throws(() => txGas(new Uint8Array(), 0, { accessList: { addresses: 0, storageKeys: 0.5 } }), /accessList.storageKeys/);
});
