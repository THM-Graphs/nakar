/** Indicates that a configured key has an empty secret. */
export class EmptyKeyError extends Error {
  /** Creates an error identifying the key with the empty secret. */
  public constructor(keyId: string) {
    super(`Empty key secret for key with id '${keyId}'.`);
  }
}
