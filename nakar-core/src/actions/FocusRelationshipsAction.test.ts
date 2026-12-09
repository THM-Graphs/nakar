import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { FocusRelationshipsAction } from './FocusRelationshipsAction';

import type { NodeData } from '../graph/NodeData';

describe('FocusRelationshipsAction', (): void => {
  describe('apply', (): void => {
    test('applies the requested graph selection or removal', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new FocusRelationshipsAction(['ab']).apply(c.context);
      assert.deepEqual(
        c.context.finish().graph.nodes.map((item: NodeData): string => item.id),
        ['a', 'b'],
      );
      assert.equal(c.context.finish().graph.edges.length, 1);
    });
  });
  describe('constructor', (): void => {
    test('accepts its initial data and collaborators', (): void => {
      const instance: FocusRelationshipsAction = new FocusRelationshipsAction([
        'ab',
      ]);
      assert.ok(instance instanceof FocusRelationshipsAction);
    });
  });
});
