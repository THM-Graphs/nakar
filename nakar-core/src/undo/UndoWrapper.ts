import type { UndoWrapperSettings } from './UndoWrapperSettings';
import { UndoWrapperStack } from './UndoWrapperStack';
import type { UndoWrapperInfo } from './UndoWrapperInfo';
import type { UndoWrapperStackEntry } from './UndoWrapperStackEntry';

/** Tracks reversible changes to a value using a caller-supplied copy function. */
export class UndoWrapper<T> {
  private _current: T;
  private readonly _undoStack: UndoWrapperStack<T>;
  private readonly _redoStack: UndoWrapperStack<T>;
  private readonly _onCopy: (input: T) => T;
  private readonly _settings: UndoWrapperSettings;

  /** Creates a history with the initial value and a capacity for each stack. */
  public constructor(
    initialValue: T,
    onCopy: (input: T) => T,
    settings: UndoWrapperSettings,
  ) {
    this._current = initialValue;
    this._undoStack = new UndoWrapperStack(settings.maximumStackSize);
    this._redoStack = new UndoWrapperStack(settings.maximumStackSize);
    this._onCopy = onCopy;
    this._settings = settings;
  }

  /** Returns the available undo and redo actions and stack sizes. */
  public get info(): UndoWrapperInfo {
    return {
      canUndo: this._undoStack.size > 0,
      canRedo: this._redoStack.size > 0,
      undoStackSize: this._undoStack.size,
      redoStackSize: this._redoStack.size,
      undoAction: this._undoStack.peek?.actionTitle ?? null,
      redoAction: this._redoStack.peek?.actionTitle ?? null,
    };
  }
  /** Returns the current value. */
  public get current(): T {
    return this._current;
  }

  /** Returns the settings provided when the history was created. */
  public get settings(): UndoWrapperSettings {
    return this._settings;
  }

  /** Replaces the current value and clears both history stacks. */
  public reset(value: T): void {
    this._undoStack.clear();
    this._redoStack.clear();
    this._current = value;
  }

  /** Saves a copy of the current value, applies the action, and clears redo history. */
  public transaction(actionTitle: string, action: (input: T) => T): T {
    const copy: T = this._onCopy(this._current);
    const newData: T = action(this._current);
    this._undoStack.push({ element: copy, actionTitle: actionTitle });
    this._redoStack.clear();
    this._current = newData;
    return newData;
  }

  /** Retains the current value in undo history, switches to a copy, and clears redo history. */
  public snapshot(actionTitle: string): void {
    const copy: T = this._onCopy(this._current);
    this._undoStack.push({ element: this._current, actionTitle: actionTitle });
    this._redoStack.clear();
    this._current = copy;
  }

  /**
   * Restores the previous value and records the current value for redo. Throws
   * if undo history is empty.
   */
  public undo(): T {
    const newCurrent: UndoWrapperStackEntry<T> = this._undoStack.pop();
    this._redoStack.push({
      element: this._onCopy(this._current),
      actionTitle: newCurrent.actionTitle,
    });
    this._current = newCurrent.element;
    return this._current;
  }

  /**
   * Restores the next value and records the current value for undo. Throws if
   * redo history is empty.
   */
  public redo(): T {
    const newCurrent: UndoWrapperStackEntry<T> = this._redoStack.pop();
    this._undoStack.push({
      element: this._onCopy(this._current),
      actionTitle: newCurrent.actionTitle,
    });
    this._current = newCurrent.element;
    return this._current;
  }
}
