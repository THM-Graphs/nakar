import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { FocusNodesAction } from './FocusNodesAction';

import type { NodeData } from '../graph/NodeData';

describe('FocusNodesAction', (): void => {
  describe('apply', (): void => {
    test('applies the requested graph selection or removal', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new FocusNodesAction(['a', 'b']).apply(c.context);
      assert.deepEqual(
        c.context.finish().graph.nodes.map((item: NodeData): string => item.id),
        ['a', 'b'],
      );
      assert.equal(c.context.finish().graph.edges.length, 1);
    });
  });
  describe('constructor', (): void => {
    test('accepts its initial data and collaborators', (): void => {
      const instance: FocusNodesAction = new FocusNodesAction(['a', 'b']);
      assert.ok(instance instanceof FocusNodesAction);
    });
  });
});
