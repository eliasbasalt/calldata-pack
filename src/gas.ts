const TX_BASE = 21_000;
const STANDARD_TOKEN_COST = 4;
const FLOOR_TOKEN_COST = 10;
const CREATE_COST = 32_000;
const INITCODE_WORD_COST = 2;

// EIP-2028 counts a zero byte as one token and a non-zero byte as four.
export function calldataTokens(data: Uint8Array): number {
  let zeros = 0;
  for (let i = 0; i < data.length; i++) if (data[i] === 0) zeros++;
  return zeros + 4 * (data.length - zeros);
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
  if (!Number.isSafeInteger(executionGas) || executionGas < 0) {
    throw new Error(`executionGas must be a non-negative integer, got ${executionGas}`);
  }
  const tokens = calldataTokens(data);
  const creation = create ? CREATE_COST + INITCODE_WORD_COST * Math.ceil(data.length / 32) : 0;
  return TX_BASE + Math.max(tokens * STANDARD_TOKEN_COST + executionGas + creation, tokens * FLOOR_TOKEN_COST);
}
