import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TaskQueue } from './TaskQueue';
import { TaskQueueTask } from './TaskQueueTask';
import type { TaskQueueState } from './TaskQueueState';

interface Deferred {
  promise: Promise<void>;
  resolve(): void;
}

const createDeferred = (): Deferred => {
  let resolveFn: (() => void) | null = null;
  const promise: Promise<void> = new Promise<void>(
    (resolve: () => void): void => {
      resolveFn = resolve;
    },
  );
  return {
    promise: promise,
    resolve: (): void => {
      resolveFn?.();
    },
  };
};

const waitUntil = async (
  condition: () => boolean,
  timeoutMs: number = 1000,
): Promise<void> => {
  const deadline: number = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) {
      assert.fail('Timed out while waiting for async queue state.');
    }
    await new Promise<void>((resolve: () => void): void => {
      setTimeout(resolve, 0);
    });
  }
};

describe('TaskQueue', (): void => {
  describe('addTask', (): void => {
    it('runs tasks sequentially and emits state updates', async (): Promise<void> => {
      // given
      const queue: TaskQueue = new TaskQueue();
      const updates: TaskQueueState[] = [];
      const execution: string[] = [];

      queue.onUpdate$.subscribe((state: TaskQueueState): void => {
        updates.push(state);
      });

      const firstTaskDone: Deferred = createDeferred();

      // when
      queue.addTask(
        new TaskQueueTask('first', async (): Promise<void> => {
          execution.push('first:start');
          await firstTaskDone.promise;
          execution.push('first:end');
        }),
      );
      queue.addTask(
        new TaskQueueTask('second', (): void => {
          execution.push('second:run');
        }),
      );

      await waitUntil((): boolean => {
        return execution.includes('first:start');
      });
      const executionWhileBlocked: string[] = [...execution];

      firstTaskDone.resolve();

      await waitUntil((): boolean => {
        return execution.includes('second:run');
      });

      // then
      assert.deepEqual(executionWhileBlocked, ['first:start']);
      assert.deepEqual(execution, ['first:start', 'first:end', 'second:run']);
      assert.deepEqual(updates, [
        { pending: ['first'], active: null },
        { pending: [], active: 'first' },
        { pending: ['second'], active: 'first' },
        { pending: ['second'], active: null },
        { pending: [], active: 'second' },
        { pending: [], active: null },
      ]);
    });

    it('publishes task errors and continues with remaining tasks', async (): Promise<void> => {
      // given
      const queue: TaskQueue = new TaskQueue();
      const errors: unknown[] = [];
      const execution: string[] = [];
      const error: Error = new Error('boom');

      queue.onError$.subscribe((input: unknown): void => {
        errors.push(input);
      });

      // when
      queue.addTask(
        new TaskQueueTask('failing', (): void => {
          execution.push('failing:run');
          throw error;
        }),
      );
      queue.addTask(
        new TaskQueueTask('next', (): void => {
          execution.push('next:run');
        }),
      );

      await waitUntil((): boolean => {
        return execution.includes('next:run');
      });

      // then
      assert.deepEqual(execution, ['failing:run', 'next:run']);
      assert.equal(errors.length, 1);
      assert.equal(errors[0], error);
    });
  });

  describe('onLog', (): void => {
    it('logs task start, non-Error failure, and subsequent success', async (): Promise<void> => {
      // given
      const queue: TaskQueue = new TaskQueue();
      const logs: string[] = [];
      const errors: unknown[] = [];
      const failure: string = 'boom';
      queue.onLog.subscribe((message: string): void => {
        logs.push(message);
      });
      queue.onError$.subscribe((error: unknown): void => {
        errors.push(error);
      });

      // when
      queue.addTask(
        new TaskQueueTask('failing', (): Promise<void> =>
          // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- Exercise TaskQueue's handling of non-Error rejections.
          Promise.reject(failure),
        ),
      );
      queue.addTask(
        new TaskQueueTask('next', (): Promise<void> => Promise.resolve()),
      );
      await waitUntil((): boolean => {
        return logs.length >= 4;
      });

      // then
      assert.deepEqual(logs, [
        "Will start task: 'failing'.",
        `Task 'failing' did error: "boom"`,
        "Will start task: 'next'.",
        "Task 'next' did finish successfully.",
      ]);
      assert.deepEqual(errors, [failure]);
    });
  });

  describe('shutdown', (): void => {
    it('clears pending queue entries on shutdown', async (): Promise<void> => {
      // given
      const queue: TaskQueue = new TaskQueue();
      const execution: string[] = [];
      const firstTaskDone: Deferred = createDeferred();

      queue.addTask(
        new TaskQueueTask('first', async (): Promise<void> => {
          execution.push('first:start');
          await firstTaskDone.promise;
          execution.push('first:end');
        }),
      );
      queue.addTask(
        new TaskQueueTask('second', (): void => {
          execution.push('second:run');
        }),
      );

      await waitUntil((): boolean => {
        return execution.includes('first:start');
      });

      // when
      queue.shutdown();
      firstTaskDone.resolve();

      await waitUntil((): boolean => {
        return execution.includes('first:end');
      });
      await new Promise<void>((resolve: () => void): void => {
        setTimeout(resolve, 10);
      });

      // then
      assert.deepEqual(execution, ['first:start', 'first:end']);
    });
  });
});
