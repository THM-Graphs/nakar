import type { UserData } from '../users/UserData';

/** Applies the host's authorization policy to the requested canvas. */
export interface CanvasAccessDelegate {
  /** Rejects with a ForbiddenError when the user may not access the canvas. */
  requireAccess(canvasId: string, user: UserData): Promise<void>;
}
