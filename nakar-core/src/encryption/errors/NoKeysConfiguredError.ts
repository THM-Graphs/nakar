/** Indicates that the encryption configuration contains no keys. */
export class NoKeysConfiguredError extends Error {
  /** Creates an error for an empty key configuration. */
  public constructor() {
    super('No encryption keys configured.');
  }
}
