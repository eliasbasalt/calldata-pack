const TX_BASE = 21_000;
const STANDARD_TOKEN_COST = 4;
const FLOOR_TOKEN_COST = 10;
const CREATE_COST = 32_000;
const INITCODE_WORD_COST = 2;
const ACCESS_LIST_ADDRESS_COST = 2_400;
const ACCESS_LIST_STORAGE_KEY_COST = 1_900;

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
// standard side, while the floor stays a function of the tokens alone. An EIP-2930 access list
// adds 2,400 gas per address and 1,900 per storage key, also on the standard side only.
export function txGas(
  data: Uint8Array,
  executionGas = 0,
  { create = false, accessList = { addresses: 0, storageKeys: 0 } } = {},
): number {
  for (const [name, value] of [
    ["executionGas", executionGas],
    ["accessList.addresses", accessList.addresses],
    ["accessList.storageKeys", accessList.storageKeys],
  ] as const) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`${name} must be a non-negative integer, got ${value}`);
    }
  }
  const tokens = calldataTokens(data);
  const creation = create ? CREATE_COST + INITCODE_WORD_COST * Math.ceil(data.length / 32) : 0;
  const access = accessList.addresses * ACCESS_LIST_ADDRESS_COST + accessList.storageKeys * ACCESS_LIST_STORAGE_KEY_COST;
  return TX_BASE + Math.max(tokens * STANDARD_TOKEN_COST + executionGas + creation + access, tokens * FLOOR_TOKEN_COST);
}
