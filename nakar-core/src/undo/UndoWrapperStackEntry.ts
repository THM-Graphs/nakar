/** A saved value and its associated action label. */
export interface UndoWrapperStackEntry<T> {
  /** Value restored when this entry is applied. */
  element: T;

  /** Display title of the action associated with the entry. */
  actionTitle: string;
}
