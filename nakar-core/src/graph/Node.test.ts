import { InvalidDataError } from '../error/InvalidDataError';
import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Node } from './Node';

import type { NodeData } from './NodeData';

describe('Node', (): void => {
  describe('kind', (): void => {
    test('identifies a node', (): void => {
      assert.equal(new Node(TestHarness.node('a')).kind, 'node');
    });
  });
  describe('move', (): void => {
    test('updates the referenced data with a detached position', (): void => {
      const data: NodeData = TestHarness.node('a');
      const position: { x: number; y: number } = { x: 10, y: -5 };
      new Node(data).move(position);
      position.x = 99;
      assert.deepEqual(data.position, { x: 10, y: -5 });
    });
    test('rejects NaN x without modifying the position', (): void => {
      const data: NodeData = TestHarness.node('a');
      assert.throws((): void => {
        new Node(data).move({ x: NaN, y: 0 });
      }, InvalidDataError);
      assert.deepEqual(data.position, { x: 0, y: 0 });
    });
    test('rejects infinite y without modifying the position', (): void => {
      const data: NodeData = TestHarness.node('a');
      assert.throws((): void => {
        new Node(data).move({ x: 0, y: Infinity });
      }, InvalidDataError);
      assert.deepEqual(data.position, { x: 0, y: 0 });
    });
    test('rejects infinite x without modifying the position', (): void => {
      const data: NodeData = TestHarness.node('a');
      assert.throws((): void => {
        new Node(data).move({ x: -Infinity, y: 0 });
      }, InvalidDataError);
      assert.deepEqual(data.position, { x: 0, y: 0 });
    });
    test('rejects NaN y without modifying the position', (): void => {
      const data: NodeData = TestHarness.node('a');
      assert.throws((): void => {
        new Node(data).move({ x: 0, y: NaN });
      }, InvalidDataError);
      assert.deepEqual(data.position, { x: 0, y: 0 });
    });
  });
  describe('setLocked', (): void => {
    test('locks the referenced node', (): void => {
      const data: NodeData = TestHarness.node('a', { locked: false });
      new Node(data).setLocked(true);
      assert.equal(data.locked, true);
    });
    test('unlocks the referenced node', (): void => {
      const data: NodeData = TestHarness.node('a', { locked: true });
      new Node(data).setLocked(false);
      assert.equal(data.locked, false);
    });
  });
});
