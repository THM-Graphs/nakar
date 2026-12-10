/** Current availability and labels for undo and redo. */
export interface UndoWrapperInfo {
  /** Whether an undo entry exists. */
  canUndo: boolean;

  /** Whether a redo entry exists. */
  canRedo: boolean;

  /** Number of available undo entries. */
  undoStackSize: number;

  /** Number of available redo entries. */
  redoStackSize: number;

  /** Title of the next action to undo, or `null`. */
  undoAction: string | null;

  /** Title of the next action to redo, or `null`. */
  redoAction: string | null;
}
