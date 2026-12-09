import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CanvasAction } from './CanvasAction';
import { CanvasActionContext } from './CanvasActionContext';
import { MockSourceAction } from '../testing/MockSourceAction.test';

void describe('CanvasAction', (): void => {
  void describe('actions', (): void => {
    void it('uses one history operation unless a subclass supplies independent actions', (): void => {
      const action: CanvasAction = new MockSourceAction(TestHarness.result());
      assert.deepEqual(action.actions, [action]);
      assert.equal(action.history, true);
      assert.equal(action.postProcess, true);
    });
  });
  void describe('apply', (): void => {
    void it('dispatches through the abstract action contract', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.harness> = TestHarness.harness();
      const context: CanvasActionContext = new CanvasActionContext(
        TestHarness.canvasData(),
        'canvas',
        h.storage.sources,
        h.delegates,
      );
      const action: CanvasAction = new MockSourceAction(
        TestHarness.result([TestHarness.node('extra')]),
      );
      await action.apply(context);
      assert.equal(context.graph.getNode('extra').id, 'extra');
      assert.equal(action.physics, 'short');
    });
  });
});
