import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { LayoutAction } from './LayoutAction';
import { CircleLayoutAction } from './CircleLayoutAction';
import { CanvasActionContext } from './CanvasActionContext';

describe('LayoutAction', (): void => {
  describe('apply', (): void => {
    test('dispatches a layout and requests long follow-up physics', async (): Promise<void> => {
      const h: ReturnType<typeof TestHarness.harness> = TestHarness.harness();
      const context: CanvasActionContext = new CanvasActionContext(
        TestHarness.canvasData(),
        'canvas',
        h.storage.sources,
        h.delegates,
      );
      const action: LayoutAction = new CircleLayoutAction(['a', 'b'], 100);
      await action.apply(context);
      assert.equal(action.physics, 'long');
      assert.equal(context.graph.getNode('a').toData().locked, true);
    });
  });
});
