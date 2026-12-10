const TX_BASE = 21_000;
const STANDARD_TOKEN_COST = 4;
const FLOOR_TOKEN_COST = 10;
const CREATE_COST = 32_000;
const INITCODE_WORD_COST = 2;

// EIP-2028 counts a zero byte as one token and a non-zero byte as four.
export function calldataTokens(data: Uint8Array): number {
  let tokens = 0;
  for (const b of data) tokens += b === 0 ? 1 : 4;
  return tokens;
}

// Calldata cost before execution, pre-Pectra: 4 gas per zero byte, 16 per non-zero.
export function calldataGas(data: Uint8Array): number {
  return calldataTokens(data) * STANDARD_TOKEN_COST;
}

// Total gas for a transaction after EIP-7623. Data-heavy transactions that do little
// execution pay the 10 gas per token floor instead of the standard rate. With `create`, the data
// is initcode: the 32,000 creation charge and EIP-3860's 2 gas per 32-byte word join the
// standard side, while the floor stays a function of the tokens alone.
export function txGas(data: Uint8Array, executionGas = 0, { create = false } = {}): number {
  return txGasBreakdown(data, executionGas, { create }).total;
}

// Both sides of the EIP-7623 comparison, for seeing how close a transaction is to the floor.
// `executionHeadroom` is how much more execution gas the transaction could spend before its
// total goes up at all: while the floor binds, extra execution is free.
export function txGasBreakdown(data: Uint8Array, executionGas = 0, { create = false } = {}) {
  if (!Number.isSafeInteger(executionGas) || executionGas < 0) {
    throw new Error(`executionGas must be a non-negative integer, got ${executionGas}`);
  }
  const tokens = calldataTokens(data);
  const creation = create ? CREATE_COST + INITCODE_WORD_COST * Math.ceil(data.length / 32) : 0;
  const standard = TX_BASE + tokens * STANDARD_TOKEN_COST + executionGas + creation;
  const floor = TX_BASE + tokens * FLOOR_TOKEN_COST;
  return {
    tokens,
    standard,
    floor,
    total: Math.max(standard, floor),
    floorApplies: floor > standard,
    executionHeadroom: Math.max(0, floor - standard),
  };
}
