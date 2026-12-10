/** Indicates an invalid canvas view setting. */
export class ViewSettingsError extends Error {
  /** Creates an error describing the invalid setting. */
  public constructor(message: string) {
    super(message);
    this.name = 'ViewSettingsError';
  }
}
