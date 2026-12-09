import type { Position } from '../graph/Position';
import { threadId } from 'node:worker_threads';
import { NodeWorkerDelegate } from '../testing/NodeWorkerDelegate.test';
import { CanvasPhysicsEvent } from '../events/CanvasPhysicsEvent';
import type { CanvasEvent } from '../events/CanvasEvent';
import { Canvas } from '../canvas/Canvas';
import { InvalidStateError } from '../error/InvalidStateError';
import { TestHarness } from '../testing/TestHarness.test';
import type { WorkerCommand } from './WorkerCommand';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { InvalidDataError } from '../error/InvalidDataError';
import { PhysicsWorker } from './PhysicsWorker';
import type { WorkerEvent } from './WorkerEvent';

describe('PhysicsWorker', (): void => {
  describe('start', (): void => {
    test('waits for startup before terminating when destroyed concurrently', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      const start: Promise<void> = h.worker.start();
      assert.throws((): void => {
        h.worker.setGraph({ nodes: {}, edges: {} });
      }, InvalidStateError);
      const stop: Promise<void> = h.worker.destroy();
      await assert.rejects(start, InvalidStateError);
      await stop;
      assert.equal(h.delegate.terminations, 1);
    });
    test('starts through the injected delegate', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      assert.equal(h.delegate.starts, 1);
    });
    test('rejects duplicate startup', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      await assert.rejects(h.worker.start(), InvalidStateError);
    });
    test('rejects startup after destruction', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.destroy();
      await assert.rejects(h.worker.start(), InvalidStateError);
    });
    test('cleans up after failed startup exactly once', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      h.delegate.startError = new Error('start failed');
      await assert.rejects(h.worker.start(), /start failed/);
      await h.worker.destroy();
      assert.equal(h.delegate.terminations, 1);
    });

    test('starts a real worker thread through Canvas', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.harness> = TestHarness.harness();
      const worker: NodeWorkerDelegate = new NodeWorkerDelegate();
      h.delegates.worker = worker;
      const canvas: Canvas = new Canvas(
        { id: 'canvas', title: null },
        h.delegates,
      );
      try {
        await canvas.bootstrap();
        assert.ok(worker.threadId > 0);
        assert.notEqual(worker.threadId, threadId);
      } finally {
        await canvas.destroy(false);
      }
    });
    test('rejects commands before the worker has started', (): void => {
      assert.throws((): void => {
        new NodeWorkerDelegate().post({ type: 'stop' });
      }, /No worker/);
    });
  });
  describe('setGraph', (): void => {
    test('rejects an inactive worker', (): void => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      assert.throws((): void => {
        h.worker.setGraph({ nodes: {}, edges: {} });
      }, InvalidStateError);
    });
    test('advances revisions with each graph update', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.setGraph({ nodes: {}, edges: {} });
      h.worker.setGraph({ nodes: {}, edges: {} });
      assert.deepEqual(
        h.delegate.commands.map((command: WorkerCommand): number | undefined =>
          command.type === 'graph' ? command.revision : undefined,
        ),
        [1, 2],
      );
    });
  });
  describe('update', (): void => {
    test(
      'continues delivering results after a delta in a real worker thread',
      { timeout: 10000 },
      async (): Promise<void> => {
        const delegate: NodeWorkerDelegate = new NodeWorkerDelegate();
        let complete: (() => void) | undefined;
        let fail: ((error: unknown) => void) | undefined;
        let updated: boolean = false;
        const done: Promise<void> = new Promise<void>(
          (resolve: () => void, reject: (error: unknown) => void): void => {
            complete = resolve;
            fail = reject;
          },
        );
        const worker: PhysicsWorker = new PhysicsWorker(delegate, {
          onMessage: (event: WorkerEvent): void => {
            if (event.type === 'positions') {
              if (!updated) {
                updated = true;
                worker.update({}, { a: true });
              } else if (event.revision === 2) {
                complete?.();
              }
            } else if (event.type === 'error') {
              fail?.(new Error(event.error));
            }
          },
          onError: (error: unknown): void => {
            fail?.(error);
          },
        });
        try {
          await worker.start();
          worker.setGraph(TestHarness.physical());
          worker.run('short');
          await done;
          assert.equal(updated, true);
        } finally {
          await worker.destroy();
        }
      },
    );
    test('sends detached deltas under a new revision', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      const positions: Record<string, Position> = { a: { x: 1, y: 2 } };
      const locks: Record<string, boolean> = { a: true };
      h.worker.update(positions, locks);
      positions['a'].x = 99;
      locks['a'] = false;
      assert.deepEqual(h.delegate.commands[0], {
        type: 'update',
        revision: 1,
        positions: { a: { x: 1, y: 2 } },
        locks: { a: true },
      });
      h.worker.run('short');
      assert.deepEqual(h.delegate.commands[1], {
        type: 'run',
        revision: 1,
        milliseconds: 1000,
      });
    });
    test('rejects a worker before startup', (): void => {
      assert.throws((): void => {
        TestHarness.setup().worker.update({}, {});
      }, InvalidStateError);
    });
    test('rejects a worker during startup', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      const start: Promise<void> = h.worker.start();
      assert.throws((): void => {
        h.worker.update({}, {});
      }, InvalidStateError);
      await start;
    });
    test('rejects a worker after destruction', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      await h.worker.destroy();
      assert.throws((): void => {
        h.worker.update({}, {});
      }, InvalidStateError);
    });
  });
  describe('run', (): void => {
    test('sends a custom finite duration', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.run({ maxMs: 250 });
      assert.deepEqual(h.delegate.commands, [
        { type: 'run', revision: 0, milliseconds: 250 },
      ]);
    });
    test('sends an unlimited duration', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.run({ maxMs: null });
      assert.deepEqual(h.delegate.commands, [
        { type: 'run', revision: 0, milliseconds: null },
      ]);
    });
    test('rejects a custom duration of 0', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      assert.throws((): void => {
        h.worker.run({ maxMs: 0 });
      }, InvalidDataError);
      assert.deepEqual(h.delegate.commands, []);
    });
    test('rejects a custom duration of -1', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      assert.throws((): void => {
        h.worker.run({ maxMs: -1 });
      }, InvalidDataError);
      assert.deepEqual(h.delegate.commands, []);
    });
    test('rejects a custom duration of Infinity', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      assert.throws((): void => {
        h.worker.run({ maxMs: Infinity });
      }, InvalidDataError);
      assert.deepEqual(h.delegate.commands, []);
    });
    test('rejects a custom duration of NaN', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      assert.throws((): void => {
        h.worker.run({ maxMs: NaN });
      }, InvalidDataError);
      assert.deepEqual(h.delegate.commands, []);
    });
    test('rejects an inactive worker', (): void => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      assert.throws((): void => {
        h.worker.run('short');
      }, InvalidStateError);
    });
    test('sends a short run for the current revision', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.run('short');
      assert.deepEqual(h.delegate.commands, [
        { type: 'run', revision: 0, milliseconds: 1000 },
      ]);
    });
    test('sends a long run for the current revision', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.run('long');
      assert.deepEqual(h.delegate.commands, [
        { type: 'run', revision: 0, milliseconds: 4000 },
      ]);
    });

    test(
      'executes physics in the real thread and delivers results through the event delegate',
      { timeout: 10000 },
      async (): Promise<void> => {
        const h: ReturnType<typeof TestHarness.harness> = TestHarness.harness();
        const worker: NodeWorkerDelegate = new NodeWorkerDelegate();
        h.delegates.worker = worker;
        const canvas: Canvas = new Canvas(
          { id: 'canvas', title: null },
          h.delegates,
        );
        let complete: (() => void) | null = null;
        const update: Promise<void> = new Promise<void>(
          (resolve: () => void): void => {
            complete = resolve;
          },
        );
        h.delegates.events = {
          handleEvent: (event: CanvasEvent): void => {
            if (event instanceof CanvasPhysicsEvent) {
              assert.ok(
                Object.values(event.positions).some(
                  (position: Position): boolean =>
                    position.x !== 0 || position.y !== 0,
                ),
              );
              complete?.();
            }
          },
        };
        try {
          await canvas.bootstrap();
          await canvas.relayout(TestHarness.user());
          await update;
        } finally {
          await canvas.destroy(false);
        }
      },
    );
  });
  describe('stop', (): void => {
    test('stops a run without terminating the worker', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.run({ maxMs: null });
      h.worker.stop();
      assert.deepEqual(h.delegate.commands.at(-1), { type: 'stop' });
      assert.equal(h.delegate.terminations, 0);
      h.worker.run('short');
      assert.equal(h.delegate.commands.at(-1)?.type, 'run');
    });
    test('rejects a worker before startup', (): void => {
      assert.throws((): void => {
        TestHarness.setup().worker.stop();
      }, InvalidStateError);
    });
    test('rejects a worker during startup', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      const starting: Promise<void> = h.worker.start();
      assert.throws((): void => {
        h.worker.stop();
      }, InvalidStateError);
      await starting;
    });
    test('rejects a destroyed worker', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      await h.worker.destroy();
      assert.throws((): void => {
        h.worker.stop();
      }, InvalidStateError);
    });
  });
  describe('onMessage', (): void => {
    test('ignores a notification before startup', (): void => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      h.worker.onMessage({ type: 'stopped', revision: 0 });
      assert.deepEqual(h.messages, []);
    });
    test('ignores a stale graph revision', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.setGraph({ nodes: {}, edges: {} });
      h.worker.onMessage({ type: 'stopped', revision: 0 });
      assert.deepEqual(h.messages, []);
    });
    test('forwards the current graph revision', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.setGraph({ nodes: {}, edges: {} });
      h.worker.onMessage({ type: 'stopped', revision: 1 });
      assert.deepEqual(h.messages, [{ type: 'stopped', revision: 1 }]);
    });
    test('forwards protocol errors', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.onMessage({ type: 'error', error: 'failed' });
      assert.deepEqual(h.messages, [{ type: 'error', error: 'failed' }]);
    });
    test('ignores notifications after termination', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.setGraph({ nodes: {}, edges: {} });
      await h.worker.destroy();
      h.worker.onMessage({ type: 'stopped', revision: 1 });
      assert.deepEqual(h.messages, []);
    });
  });
  describe('onError', (): void => {
    test('ignores transport errors before startup', (): void => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      h.worker.onError('before');
      assert.deepEqual(h.errors, []);
    });
    test('forwards transport errors while active', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.worker.onError('during');
      assert.deepEqual(h.errors, ['during']);
    });
    test('ignores transport errors after termination', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      await h.worker.destroy();
      h.worker.onError('after');
      assert.deepEqual(h.errors, []);
    });
  });
  describe('destroy', (): void => {
    test('terminates only once even when termination fails', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      await h.worker.start();
      h.delegate.terminateError = new Error('termination failed');
      await assert.rejects(h.worker.destroy(), /termination failed/);
      await assert.rejects(h.worker.destroy(), /termination failed/);
      assert.equal(h.delegate.terminations, 1);
    });

    test('allows repeated termination of an unused adapter', async (): Promise<void> => {
      const worker: NodeWorkerDelegate = new NodeWorkerDelegate();
      await worker.terminate();
      await worker.terminate();
      assert.equal(worker.threadId, 0);
    });
  });
  describe('constructor', (): void => {
    test('retains its initial data and collaborators', (): void => {
      const h: ReturnType<typeof TestHarness.setup> = TestHarness.setup();
      assert.equal(h.delegate.starts, 0);
      assert.deepEqual(h.messages, []);
    });
  });
});
