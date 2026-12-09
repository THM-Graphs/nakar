import type { UserData } from './UserData';

/**
 * References an identity authenticated by the host.
 */
export class CanvasUser {
  /**
   * References the adapter-authenticated identity data; authentication itself belongs to the host.
   * @param _data - Data object or snapshot used to initialize the operation.
   */
  public constructor(private readonly _data: UserData) {}

  /**
   * Returns a deep snapshot that callers can modify without mutating the referenced data.
   * @returns A deep snapshot that callers can modify without mutating the referenced data.
   */
  public toData(): UserData {
    return structuredClone(this._data);
  }
}
