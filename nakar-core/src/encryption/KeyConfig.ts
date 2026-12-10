/** Secrets and active key selection for authenticated encryption. */
export interface KeyConfig {
  /** Identifier of the key used for new ciphertexts. */
  currentKeyId: string;

  /** Secrets indexed by key ID. Each secret must contain at least 32 characters. */
  keys: Record<string, string>;
}
