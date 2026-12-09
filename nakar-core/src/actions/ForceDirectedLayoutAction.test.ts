import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ForceDirectedLayoutAction } from './ForceDirectedLayoutAction';

describe('ForceDirectedLayoutAction', (): void => {
  describe('apply', (): void => {
    test('resolves a scenario label when it is applied', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      for (const node of c.context.data.graph.nodes) {
        node.locked = true;
      }
      c.context.data.graph.nodes[0].labels = ['Selected'];
      new ForceDirectedLayoutAction('Selected').apply(c.context);
      assert.equal(c.context.data.graph.nodes[0].locked, false);
      assert.equal(c.context.data.graph.nodes[1].locked, true);
    });
    test('unlocks selected nodes and keeps other locks', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      c.context.graph.getNode('a').setLocked(true);
      c.context.graph.getNode('b').setLocked(true);
      new ForceDirectedLayoutAction(['a']).apply(c.context);
      assert.equal(c.context.graph.getNode('a').toData().locked, false);
      assert.equal(c.context.graph.getNode('b').toData().locked, true);
    });
  });
  describe('constructor', (): void => {
    test('accepts its initial data and collaborators', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      c.context.graph.getNode('a').setLocked(true);
      c.context.graph.getNode('b').setLocked(true);
      const instance: ForceDirectedLayoutAction = new ForceDirectedLayoutAction(
        ['a'],
      );
      assert.ok(instance instanceof ForceDirectedLayoutAction);
    });
  });
});
