import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ZodError } from 'zod';
import type { PhysicalGraph, PhysicalNode } from 'nakar-core/physics';
import { ViewSettings } from 'nakar-core/view-settings';
import { Graph, Node } from './index';
import { GraphTestData } from './testing/GraphTestData.test';

describe('Graph', (): void => {
  describe('fromUnknown', (): void => {
    it('hydrates nodes, edges and table values', (): void => {
      // given
      const plain: ReturnType<Graph['toPlain']> = {
        ...Graph.empty().toPlain(),
        nodes: [GraphTestData.node('a'), GraphTestData.node('b')],
        edges: [GraphTestData.edge('e', 'a', 'b')],
        tableData: [{ count: 2 }],
      };

      // when
      const actual: Graph = Graph.fromUnknown(plain);

      // then
      assert.equal(actual.size, 3);
      assert.deepEqual(Graph.schema.parse(actual.toPlain()), plain);
    });
    it('rejects an invalid snapshot', (): void => {
      // given
      const invalid: unknown = { nodes: 'not an array' };

      // then
      assert.throws((): Graph => Graph.fromUnknown(invalid), ZodError);
    });
  });
  describe('fromUnknownOrEmpty', (): void => {
    it('returns an empty graph for invalid data', (): void => {
      // given
      const invalid: unknown = null;

      // when
      const graph: Graph = Graph.fromUnknownOrEmpty(invalid);

      // then
      assert.equal(graph.size, 0);
      assert.deepEqual(graph.tableData, []);
    });
  });
  describe('removeDanglingEdges', (): void => {
    it('retains edges whose endpoints are present', (): void => {
      // given
      const graph: Graph = Graph.fromPlain({
        ...Graph.empty().toPlain(),
        nodes: [GraphTestData.node('a'), GraphTestData.node('b')],
        edges: [
          GraphTestData.edge('valid', 'a', 'b'),
          GraphTestData.edge('dangling', 'a', 'missing'),
        ],
      });

      // when
      const removed: number = graph.removeDanglingEdges();

      // then
      assert.equal(removed, 1);
      assert.deepEqual(graph.edges.keys.toArray(), ['valid']);
    });
  });
  describe('copy', (): void => {
    it('copies node positions independently', (): void => {
      // given
      const graph: Graph = Graph.fromPlain({
        ...Graph.empty().toPlain(),
        nodes: [GraphTestData.node('n')],
      });

      // when
      const copied: Graph = graph.copy();
      const copiedNode: Node | null = copied.nodes.get('n');
      assert.ok(copiedNode);
      copiedNode.position.x = 90;

      // then
      assert.equal(graph.nodes.get('n')?.position.x, 2);
    });
  });

  describe('getNeighborsOfNode', (): void => {
    it('combines both directions and ignores missing or duplicate neighbors', (): void => {
      // given
      const center: Node = Node.fromPlain(GraphTestData.node('a'));
      const graph: Graph = Graph.fromPlain({
        ...Graph.empty().toPlain(),
        nodes: [
          GraphTestData.node('a'),
          GraphTestData.node('b'),
          GraphTestData.node('c'),
        ],
        edges: [
          GraphTestData.edge('ab', 'a', 'b'),
          GraphTestData.edge('ba', 'b', 'a'),
          GraphTestData.edge('ca', 'c', 'a'),
          GraphTestData.edge('missing', 'a', 'missing'),
        ],
      });

      // when
      const neighbors: string[] = graph
        .getNeighborsOfNode(center)
        .toArrayBy((node: Node): string => node.id);

      // then
      assert.deepEqual(neighbors.sort(), ['b', 'c']);
    });
  });

  describe('getClusterBuddiesOfNode', (): void => {
    it('requires matching neighbors, source and label', (): void => {
      // given
      const graph: Graph = Graph.fromPlain({
        ...Graph.empty().toPlain(),
        nodes: [
          GraphTestData.node('a'),
          GraphTestData.node('peer'),
          GraphTestData.node('neighbor'),
          GraphTestData.node('extra'),
          GraphTestData.node('differentNeighbors'),
          { ...GraphTestData.node('differentSource'), sourceId: 'other' },
          { ...GraphTestData.node('differentLabel'), labels: ['place'] },
        ],
        edges: [
          GraphTestData.edge('a', 'a', 'neighbor'),
          GraphTestData.edge('peer', 'peer', 'neighbor'),
          GraphTestData.edge('other', 'differentNeighbors', 'neighbor'),
          GraphTestData.edge('extra', 'differentNeighbors', 'extra'),
          GraphTestData.edge('source', 'differentSource', 'neighbor'),
          GraphTestData.edge('label', 'differentLabel', 'neighbor'),
        ],
      });
      const node: Node | null = graph.nodes.get('a');
      assert.ok(node);

      // when
      const ids: string[] = graph
        .getClusterBuddiesOfNode(node, 'person')
        .toArrayBy((buddy: Node): string => buddy.id);

      // then
      assert.deepEqual(ids.sort(), ['a', 'peer']);
    });
  });

  describe('toPhysicalGraph', (): void => {
    it('projects node geometry and edge endpoints for the simulation', (): void => {
      // given
      const graph: Graph = Graph.fromPlain({
        ...Graph.empty().toPlain(),
        nodes: [
          GraphTestData.node('a'),
          { ...GraphTestData.node('b'), locked: true },
        ],
        edges: [GraphTestData.edge('e', 'a', 'b')],
      });
      const settings: ViewSettings = ViewSettings.default();

      // when
      const physical: PhysicalGraph = graph.toPhysicalGraph(settings);

      // then
      assert.deepEqual(physical.nodes['b'], {
        id: 'b',
        radius: Node.defaultRadius,
        positionX: 2,
        positionY: 3,
        locked: true,
        velocityX: 0,
        velocityY: 0,
      });
      assert.deepEqual(physical.edges['e'], {
        id: 'e',
        startNodeId: 'a',
        endNodeId: 'b',
        edgeType: 'knows',
        title: 'knows',
      });
    });
  });

  describe('applyPhysicalGraph', (): void => {
    it('updates movable nodes while skipping locked and unknown nodes', (): void => {
      // given
      const graph: Graph = Graph.fromPlain({
        ...Graph.empty().toPlain(),
        nodes: [
          GraphTestData.node('a'),
          { ...GraphTestData.node('b'), locked: true },
        ],
      });
      const physical: PhysicalGraph = graph.toPhysicalGraph(
        ViewSettings.default(),
      );
      const movable: PhysicalNode | null = physical.nodes['a'];
      const locked: PhysicalNode | null = physical.nodes['b'];
      assert.ok(movable);
      assert.ok(locked);
      movable.positionX = 12;
      movable.positionY = -7;
      locked.positionX = 41;
      physical.nodes['missing'] = { ...movable, id: 'missing' };

      // when
      graph.applyPhysicalGraph(physical);

      // then
      assert.deepEqual(graph.nodes.get('a')?.position.toPlain(), {
        x: 12,
        y: -7,
      });
      assert.deepEqual(graph.nodes.get('b')?.position.toPlain(), {
        x: 2,
        y: 3,
      });
      assert.equal(graph.nodes.get('missing'), null);
    });
  });
});
