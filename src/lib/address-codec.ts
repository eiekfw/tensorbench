import { blake2AsU8a, decodeAddress, encodeAddress } from '@polkadot/util-crypto';
import { hexToU8a, isHex, u8aConcat, u8aToHex } from '@polkadot/util';

export interface AddressConversionResult {
  input: string;
  detectedType: 'ss58' | 'evm_h160' | 'bytes32';
  ss58Format42: string;
  publicKeyHex32: string;
  /**
   * Standard Subtensor Frontier HashedAddressMapping (H160 -> AccountId32):
   * blake2_256(b"evm:" || h160)
   */
  frontierMappedSs58?: string;
  /**
   * Truncated H160 representation (first 20 bytes of AccountId32) used by certain EVM display helpers.
   */
  truncatedH160: string;
  valid: boolean;
  note: string;
}

const EVM_PREFIX = new TextEncoder().encode('evm:');

/**
 * Derive a deterministic H160 display address from an SS58 account (first 20 bytes of AccountId32).
 */
export function ss58ToTruncatedH160(ss58: string): string {
  try {
    const pub = decodeAddress(ss58);
    return u8aToHex(pub.slice(0, 20));
  } catch {
    return '0x0000000000000000000000000000000000000000';
  }
}

/**
 * Convert between Bittensor SS58 (Substrate prefix 42), 32-byte Public Key hex,
 * and Subtensor EVM H160 addresses (using Frontier HashedAddressMapping: blake2_256("evm:" + h160)).
 */
export function convertBittensorAddress(rawInput: string): AddressConversionResult {
  const input = rawInput.trim();

  // Case 1: EVM H160 (0x + 40 hex chars)
  if (isHex(input) && input.length === 42) {
    const h160Bytes = hexToU8a(input);
    const hashedAccountId = blake2AsU8a(u8aConcat(EVM_PREFIX, h160Bytes), 256);
    const mappedSs58 = encodeAddress(hashedAccountId, 42);
    return {
      input,
      detectedType: 'evm_h160',
      ss58Format42: mappedSs58,
      frontierMappedSs58: mappedSs58,
      publicKeyHex32: u8aToHex(hashedAccountId),
      truncatedH160: input.toLowerCase(),
      valid: true,
      note: 'Mapped EVM H160 → Substrate AccountId32 via Frontier HashedAddressMapping: blake2_256("evm:" || h160).',
    };
  }

  // Case 2: Raw 32-byte Public Key (0x + 64 hex chars)
  if (isHex(input) && input.length === 66) {
    const pub = hexToU8a(input);
    const ss58 = encodeAddress(pub, 42);
    return {
      input,
      detectedType: 'bytes32',
      ss58Format42: ss58,
      publicKeyHex32: input.toLowerCase(),
      truncatedH160: u8aToHex(pub.slice(0, 20)),
      valid: true,
      note: 'Decoded raw 32-byte AccountId32 into Bittensor SS58 (prefix 42) and 20-byte truncated H160.',
    };
  }

  // Case 3: SS58 Address
  try {
    const pub = decodeAddress(input);
    const canonicalSs58 = encodeAddress(pub, 42);
    return {
      input,
      detectedType: 'ss58',
      ss58Format42: canonicalSs58,
      publicKeyHex32: u8aToHex(pub),
      truncatedH160: u8aToHex(pub.slice(0, 20)),
      valid: true,
      note: 'Decoded Bittensor SS58 → 32-byte hotkey/coldkey bytes32 (for Solidity ISubtensorStaking calls) + 20-byte H160.',
    };
  } catch {
    return {
      input,
      detectedType: 'ss58',
      ss58Format42: '',
      publicKeyHex32: '',
      truncatedH160: '',
      valid: false,
      note: 'Invalid address. Provide a Bittensor SS58 address (e.g. 5CaCek...), 0x H160 (42 chars), or 0x bytes32 (66 chars).',
    };
  }
}
