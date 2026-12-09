import { CanvasError } from './CanvasError';

/**
 * Reports missing authorization, session ownership or source access.
 */
export class ForbiddenError extends CanvasError {
  /**
   * Creates an error with the stable `forbidden` code.
   * @param message - Human-readable description of the failed operation.
   */
  public constructor(message: string) {
    super('forbidden', message);
    this.name = 'ForbiddenError';
  }
}
