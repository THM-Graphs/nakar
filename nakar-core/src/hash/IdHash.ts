import { createHash } from 'crypto';

/** Creates deterministic hashes for string identifiers. */
export class IdHash {
  /** Returns the SHA-256 digest of the UTF-8 input as a hexadecimal string. */
  public static create(input: string): string {
    return createHash('sha256').update(input, 'utf8').digest('hex');
  }
}
