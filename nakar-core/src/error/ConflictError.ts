import { CanvasError } from './CanvasError';

/**
 * Reports a state conflict such as an identity attempting to take over another user's session.
 */
export class ConflictError extends CanvasError {
  /**
   * Creates an error with the stable `conflict` code.
   * @param message - Human-readable description of the failed operation.
   */
  public constructor(message: string) {
    super('conflict', message);
    this.name = 'ConflictError';
  }
}
