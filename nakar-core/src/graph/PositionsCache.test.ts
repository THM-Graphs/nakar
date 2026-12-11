import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Graph, PositionsCache } from './index';
import { GraphTestData } from './testing/GraphTestData.test';

describe('PositionsCache', (): void => {
  describe('applyToGraph', (): void => {
    it('restores positions and locks for cached nodes and leaves new nodes alone', (): void => {
      // given
      const original: Graph = Graph.fromPlain({
        ...Graph.empty().toPlain(),
        nodes: [
          {
            ...GraphTestData.node('a'),
            position: { x: 8, y: 9 },
            locked: true,
          },
        ],
      });
      const target: Graph = Graph.fromPlain({
        ...Graph.empty().toPlain(),
        nodes: [GraphTestData.node('a'), GraphTestData.node('b')],
      });
      const cache: PositionsCache = PositionsCache.fromGraph(original);

      // when
      cache.applyToGraph(target);

      // then
      assert.deepEqual(target.nodes.get('a')?.position.toPlain(), {
        x: 8,
        y: 9,
      });
      assert.equal(target.nodes.get('a')?.locked, true);
      assert.equal(target.nodes.get('b')?.locked, false);
      assert.deepEqual(target.nodes.get('b')?.position.toPlain(), {
        x: 2,
        y: 3,
      });
      assert.notEqual(
        target.nodes.get('a')?.position,
        original.nodes.get('a')?.position,
      );
    });
  });
});
