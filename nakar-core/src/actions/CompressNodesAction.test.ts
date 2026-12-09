import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { CompressNodesAction } from './CompressNodesAction';

describe('CompressNodesAction', (): void => {
  describe('apply', (): void => {
    test('obtains cluster ids from the runtime delegate', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      c.context.data.graph.edges = [
        TestHarness.edge('ac', 'a', 'c'),
        TestHarness.edge('bc', 'b', 'c'),
      ];
      new CompressNodesAction('Person').apply(c.context);
      assert.equal(
        c.context.graph.getNode('generated-1').representationCount(),
        2,
      );
    });
  });
  describe('constructor', (): void => {
    test('accepts its initial data and collaborators', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      c.context.data.graph.edges = [
        TestHarness.edge('ac', 'a', 'c'),
        TestHarness.edge('bc', 'b', 'c'),
      ];
      const instance: CompressNodesAction = new CompressNodesAction('Person');
      assert.ok(instance instanceof CompressNodesAction);
    });
  });
});
