/** Serialized AES-GCM output with the metadata required for decryption. */
export interface EncryptedPayload {
  /** Identifier of the key used to encrypt the payload. */
  keyId: string;

  /** Base64-encoded initialization vector. */
  iv: string;

  /** Base64-encoded authentication tag. */
  authTag: string;

  /** Base64-encoded ciphertext. */
  ciphertext: string;

  /** Payload format version. */
  version: 1;
}
