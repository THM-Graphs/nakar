import type { UndoWrapperStackEntry } from './UndoWrapperStackEntry';

/** Bounded last-in, first-out storage for undo or redo entries. */
export class UndoWrapperStack<T> {
  private _stack: UndoWrapperStackEntry<T>[];
  private readonly _size: number;

  /** Creates an empty stack with the supplied capacity. */
  public constructor(size: number) {
    this._stack = [];
    this._size = size;
  }

  /** Number of entries currently stored. */
  public get size(): number {
    return this._stack.length;
  }

  /** Most recent entry, or `null` when empty. */
  public get peek(): UndoWrapperStackEntry<T> | null {
    if (this._stack.length === 0) {
      return null;
    }
    return this._stack[this._stack.length - 1];
  }

  /** Adds an entry and discards the oldest entries that exceed capacity. */
  public push(element: UndoWrapperStackEntry<T>): void {
    this._stack.push(element);
    this._trim();
  }

  /** Removes and returns the most recent entry. Throws when empty. */
  public pop(): UndoWrapperStackEntry<T> {
    const element: UndoWrapperStackEntry<T> | undefined = this._stack.pop();
    if (element == null) {
      throw new Error('Unable to get element from stack.');
    }
    return element;
  }

  /** Removes all entries. */
  public clear(): void {
    this._stack = [];
  }

  private _trim(): void {
    if (this._stack.length > this._size) {
      this._stack.splice(0, this._stack.length - this._size);
    }
  }
}
