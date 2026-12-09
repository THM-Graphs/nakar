import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CanvasActionContext } from './CanvasActionContext';
import { HierarchyLayoutAction } from './HierarchyLayoutAction';

import type { NodeData } from '../graph/NodeData';

describe('HierarchyLayoutAction', (): void => {
  describe('apply', (): void => {
    test('lays out a hierarchy and locks the resulting graph', async (): Promise<void> => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      await new HierarchyLayoutAction('KNOWS').apply(c.context);
      const a: NodeData = c.context.graph.getNode('a').toData();
      const b: NodeData = c.context.graph.getNode('b').toData();
      assert.equal(a.locked, true);
      assert.notDeepEqual(a.position, b.position);
      const grabbed: CanvasActionContext = new CanvasActionContext(
        TestHarness.canvasData(),
        'canvas',
        c.h.storage.sources,
        c.h.delegates,
        ['a'],
      );
      await new HierarchyLayoutAction('KNOWS').apply(grabbed);
      assert.deepEqual(grabbed.graph.getNode('a').toData().position, {
        x: 0,
        y: 0,
      });
    });
  });
  describe('constructor', (): void => {
    test('accepts its initial data and collaborators', (): void => {
      const instance: HierarchyLayoutAction = new HierarchyLayoutAction(
        'KNOWS',
      );
      assert.ok(instance instanceof HierarchyLayoutAction);
    });
  });
});
