/** Indicates that a requested key ID is absent from the configuration. */
export class UnknownKeyIdError extends Error {
  /** Creates an error identifying the missing key. */
  public constructor(keyId: string) {
    super(`Encryption key '${keyId}' not found.`);
  }
}
