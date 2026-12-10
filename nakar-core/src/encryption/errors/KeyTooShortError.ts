/** Indicates that a key secret has fewer than 32 characters. */
export class KeyTooShortError extends Error {
  /** Creates an error identifying the key with the short secret. */
  public constructor(keyId: string) {
    super(`Key of id '${keyId}' does not meet minimum key length criteria.`);
  }
}
