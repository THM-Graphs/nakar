import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Element } from './Element';
import { Node } from './Node';
import { Edge } from './Edge';

import type { NodeData } from './NodeData';

describe('Element', (): void => {
  describe('representationCount', (): void => {
    test('counts an individual element as one', (): void => {
      assert.equal(new Node(TestHarness.node('a')).representationCount(), 1);
    });
    test('counts the represented cluster members', (): void => {
      assert.equal(
        new Edge(
          TestHarness.edge('ab', 'a', 'b', { compressed: ['1', '2'] }),
        ).representationCount(),
        2,
      );
    });
  });
  describe('toData', (): void => {
    test('returns a deep copy', (): void => {
      const data: NodeData = TestHarness.node('a');
      const model: Node = new Node(data);
      model.toData().properties['name'] = 'changed';
      assert.equal(data.properties['name'], 'a');
    });
  });
  describe('id', (): void => {
    test('returns the canonical ID of the referenced data', (): void => {
      const element: Element = new Node(TestHarness.node('a'));
      assert.equal(element.id, 'a');
    });
  });
  describe('kind', (): void => {
    test('dispatches the element kind polymorphically', (): void => {
      const elements: Element[] = [
        new Node(TestHarness.node('a')),
        new Edge(TestHarness.edge('ab')),
      ];
      assert.deepEqual(
        elements.map((element: Element): string => element.kind),
        ['node', 'edge'],
      );
    });
  });
  describe('isCluster', (): void => {
    test('identifies an individual element', (): void => {
      assert.equal(new Node(TestHarness.node('a')).isCluster, false);
    });
    test('identifies a compressed element', (): void => {
      assert.equal(
        new Edge(TestHarness.edge('ab', 'a', 'b', { compressed: ['1', '2'] }))
          .isCluster,
        true,
      );
    });
  });
  describe('constructor', (): void => {
    test('retains its initial data and collaborators', (): void => {
      const data: NodeData = TestHarness.node('a');
      const element: Element = new Node(data);
      data.properties['name'] = 'updated';
      assert.equal(element.toData().properties['name'], 'updated');
    });
  });
});
