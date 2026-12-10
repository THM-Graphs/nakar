import type { TaskQueueTask } from './TaskQueueTask';
import type { Observable } from 'rxjs';
import { Subject } from 'rxjs';
import type { TaskQueueState } from './TaskQueueState';
import { match, P } from 'ts-pattern';

/** Runs synchronous and asynchronous tasks sequentially in submission order. */
export class TaskQueue {
  private _queue: TaskQueueTask[];
  private _currentTask: TaskQueueTask | null;
  private readonly _onLog: Subject<string>;
  private readonly _onUpdate: Subject<TaskQueueState>;
  private readonly _onError: Subject<unknown>;

  /** Creates an empty queue. */
  public constructor() {
    this._queue = [];
    this._currentTask = null;
    this._onLog = new Subject();
    this._onUpdate = new Subject();
    this._onError = new Subject();
  }

  /** Emits task lifecycle log messages. */
  public get onLog(): Observable<string> {
    return this._onLog.asObservable();
  }

  /** Emits the titles of pending tasks and the active task as the queue advances. */
  public get onUpdate$(): Observable<TaskQueueState> {
    return this._onUpdate.asObservable();
  }

  /** Emits errors raised by task actions. */
  public get onError$(): Observable<unknown> {
    return this._onError.asObservable();
  }

  /** Enqueues a task and starts processing if the queue is idle. */
  public addTask(task: TaskQueueTask): void {
    this._queue.push(task);
    this._check();
  }

  /** Discards pending tasks while the active task may finish. */
  public shutdown(): void {
    this._queue = [];
  }

  private _check(): void {
    this._propagateUpdate();

    if (this._currentTask != null) {
      return;
    }
    if (this._queue.length === 0) {
      return;
    }

    void (async (): Promise<void> => {
      const newTask: TaskQueueTask = this._queue[0];
      this._queue.splice(0, 1);
      this._currentTask = newTask;

      this._onLog.next(`Will start task: '${newTask.title}'.`);
      this._propagateUpdate();

      try {
        await this._enqueueEventLoop();
        await newTask.action();
        this._onLog.next(`Task '${newTask.title}' did finish successfully.`);
      } catch (error) {
        this._onLog.next(
          `Task '${newTask.title}' did error: ${match(error)
            .with(P.instanceOf(Error), (e: Error): string => e.message)
            .otherwise((e: unknown): string => JSON.stringify(e))}`,
        );
        this._onError.next(error);
      }

      this._currentTask = null;

      this._check();
    })();
  }

  private _propagateUpdate(): void {
    this._onUpdate.next({
      pending: this._queue.map((task: TaskQueueTask): string => task.title),
      active: this._currentTask?.title ?? null,
    });
  }

  private async _enqueueEventLoop(): Promise<void> {
    await new Promise<void>((resolve: () => void): void => {
      setImmediate((): void => {
        resolve();
      });
    });
  }
}
