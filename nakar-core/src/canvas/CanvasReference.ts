/**
 * Identifies a canvas without loading its graph.
 */
export interface CanvasReference {
  /**
   * Canonical identity of this domain object.
   */
  id: string;

  /**
   * Display title of the object or action.
   */
  title: string | null;
}
