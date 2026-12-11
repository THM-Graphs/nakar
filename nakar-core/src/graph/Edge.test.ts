import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Edge } from './index';
import { GraphTestData } from './testing/GraphTestData.test';

describe('Edge', (): void => {
  describe('isParallelTo', (): void => {
    it('recognizes reversed endpoints', (): void => {
      // given
      const edge: Edge = Edge.fromPlain(GraphTestData.edge('e', 'a', 'b'));
      const opposite: Edge = Edge.fromPlain(GraphTestData.edge('f', 'b', 'a'));

      // when
      const actual: boolean = edge.isParallelTo(opposite);

      // then
      assert.equal(actual, true);
    });
    it('rejects edges with different endpoint pairs', (): void => {
      // given
      const edge: Edge = Edge.fromPlain(GraphTestData.edge('e', 'a', 'b'));
      const other: Edge = Edge.fromPlain(GraphTestData.edge('f', 'a', 'c'));

      // when
      const actual: boolean = edge.isParallelTo(other);

      // then
      assert.equal(actual, false);
    });
  });
  describe('representationCount', (): void => {
    it('counts an uncompressed edge once', (): void => {
      // given
      const edge: Edge = Edge.fromPlain(GraphTestData.edge('e', 'a', 'b'));

      // when
      const count: number = edge.representationCount;

      // then
      assert.equal(count, 1);
    });
    it('counts compressed members', (): void => {
      // given
      const edge: Edge = Edge.fromPlain({
        ...GraphTestData.edge('e', 'a', 'b'),
        compressed: ['a', 'b', 'c'],
      });

      // when
      const count: number = edge.representationCount;

      // then
      assert.equal(count, 3);
    });
  });
  describe('byChangingStartNodeId', (): void => {
    it('changes only the start endpoint', (): void => {
      // given
      const edge: Edge = Edge.fromPlain(GraphTestData.edge('e', 'a', 'b'));

      // when
      const moved: Edge = edge.byChangingStartNodeId('c');

      // then
      assert.equal(edge.startNodeId, 'a');
      assert.deepEqual(moved.toPlain(), {
        ...edge.toPlain(),
        startNodeId: 'c',
      });
    });
  });
  describe('byChangingEndNodeId', (): void => {
    it('changes only the end endpoint', (): void => {
      // given
      const edge: Edge = Edge.fromPlain(GraphTestData.edge('e', 'a', 'b'));

      // when
      const moved: Edge = edge.byChangingEndNodeId('c');

      // then
      assert.equal(edge.endNodeId, 'b');
      assert.deepEqual(moved.toPlain(), { ...edge.toPlain(), endNodeId: 'c' });
    });
  });
});
