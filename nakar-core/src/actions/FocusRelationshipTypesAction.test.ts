import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { FocusRelationshipTypesAction } from './FocusRelationshipTypesAction';

import type { NodeData } from '../graph/NodeData';

describe('FocusRelationshipTypesAction', (): void => {
  describe('apply', (): void => {
    test('applies the requested graph selection or removal', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new FocusRelationshipTypesAction(['OTHER']).apply(c.context);
      assert.deepEqual(
        c.context.finish().graph.nodes.map((item: NodeData): string => item.id),
        ['a', 'b', 'c'],
      );
      assert.equal(c.context.finish().graph.edges.length, 0);
    });
  });
  describe('constructor', (): void => {
    test('accepts its initial data and collaborators', (): void => {
      const instance: FocusRelationshipTypesAction =
        new FocusRelationshipTypesAction(['OTHER']);
      assert.ok(instance instanceof FocusRelationshipTypesAction);
    });
  });
});
