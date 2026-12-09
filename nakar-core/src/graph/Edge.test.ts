import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Edge } from './Edge';

describe('Edge', (): void => {
  describe('kind', (): void => {
    test('identifies a relationship', (): void => {
      assert.equal(new Edge(TestHarness.edge('ab')).kind, 'edge');
    });
  });
  describe('isDangling', (): void => {
    test('handles both endpoints', (): void => {
      assert.equal(
        new Edge(TestHarness.edge('ab')).isDangling(['a', 'b']),
        false,
      );
    });
    test('handles only the start endpoint', (): void => {
      assert.equal(new Edge(TestHarness.edge('ab')).isDangling(['a']), true);
    });
    test('handles only the end endpoint', (): void => {
      assert.equal(new Edge(TestHarness.edge('ab')).isDangling(['b']), true);
    });
    test('handles no endpoints', (): void => {
      assert.equal(new Edge(TestHarness.edge('ab')).isDangling([]), true);
    });
    test('keeps a self-loop when its node exists', (): void => {
      assert.equal(
        new Edge(TestHarness.edge('aa', 'a', 'a')).isDangling(['a']),
        false,
      );
    });
  });
});
