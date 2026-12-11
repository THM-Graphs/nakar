import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  Edge as ExternalEdge,
  Node as ExternalNode,
} from 'nakar-core/graph-database';
import { IdHash } from 'nakar-core/hash';
import {
  Edge,
  EdgeIndex,
  ElementCreationReason,
  Node,
  NodeIndex,
} from './index';
import { GraphTestData } from './testing/GraphTestData.test';

describe('EdgeIndex', (): void => {
  describe('add', (): void => {
    it('blocks compressed native IDs only within the source of the cluster', (): void => {
      // given
      const cluster: Edge = Edge.fromPlain({
        ...GraphTestData.edge('cluster', 'a', 'b'),
        compressed: ['member'],
      });
      const member: Edge = Edge.fromPlain(
        GraphTestData.edge('member', 'a', 'b'),
      );
      const foreign: Edge = Edge.fromPlain({
        ...member.toPlain(),
        id: 'foreign',
        sourceId: 'other',
      });
      const index: EdgeIndex = new EdgeIndex([cluster]);

      // when
      const blocked: boolean = index.add(member);
      const foreignAdded: boolean = index.add(foreign);

      // then
      assert.equal(blocked, false);
      assert.equal(foreignAdded, true);
      assert.equal(index.has(member.id), false);
      assert.deepEqual(index.typeHistogram.toRecord(), { knows: 2 });
    });
    it('indexes endpoints, type and properties and rejects a duplicate', (): void => {
      // given
      const index: EdgeIndex = new EdgeIndex([]);
      const edge: Edge = Edge.fromPlain(GraphTestData.edge('e', 'a', 'b'));

      // when
      const added: boolean = index.add(edge);
      const duplicate: boolean = index.add(edge);

      // then
      assert.equal(added, true);
      assert.equal(duplicate, false);
      assert.deepEqual(index.getByStartAndEndNodeId('a', 'b'), [edge]);
      assert.deepEqual(index.getByType('knows').toArray(), [edge]);
      assert.equal(index.typeHistogram.get('knows'), 1);
      assert.deepEqual(
        index.propertyHistogram.get('weight')?.get('2')?.toArray(),
        ['e'],
      );
    });
  });
  describe('getByStartOrEndNodeId', (): void => {
    it('returns a self loop only once', (): void => {
      // given
      const loop: Edge = Edge.fromPlain(GraphTestData.edge('loop', 'a', 'a'));
      const index: EdgeIndex = new EdgeIndex([loop]);

      // when
      const actual: Edge[] = index.getByStartOrEndNodeId('a').toArray();

      // then
      assert.deepEqual(actual, [loop]);
    });
  });
  describe('remove', (): void => {
    it('removes the indexed edge when given a copy', (): void => {
      const edge: Edge = Edge.fromPlain(GraphTestData.edge('e', 'a', 'b'));
      const index: EdgeIndex = new EdgeIndex([edge]);

      assert.equal(index.remove(edge.copy()), true);

      assert.equal(index.get(edge.id), null);
      assert.deepEqual(index.getByType('knows').toArray(), []);
      assert.deepEqual(index.getByStartAndEndNodeId('a', 'b'), []);
    });

    it('subtracts represented edges while preserving shared type, property and endpoint buckets', (): void => {
      // given
      const cluster: Edge = Edge.fromPlain({
        ...GraphTestData.edge('cluster', 'a', 'b'),
        compressed: ['first', 'second', 'third'],
      });
      const sameEndpoints: Edge = Edge.fromPlain(
        GraphTestData.edge('same', 'a', 'b'),
      );
      const opposite: Edge = Edge.fromPlain({
        ...GraphTestData.edge('opposite', 'b', 'a'),
        type: 'related',
        properties: { properties: { weight: '2' } },
      });
      const index: EdgeIndex = new EdgeIndex([
        cluster,
        sameEndpoints,
        opposite,
      ]);
      assert.deepEqual(index.typeHistogram.toRecord(), {
        knows: 4,
        related: 1,
      });
      assert.deepEqual(
        index.propertyHistogram.get('weight')?.get('2')?.toArray(),
        ['cluster', 'same'],
      );

      // when
      index.remove(cluster);

      // then
      assert.deepEqual(index.typeHistogram.toRecord(), {
        knows: 1,
        related: 1,
      });
      assert.deepEqual(index.getByType('knows').toArray(), [sameEndpoints]);
      assert.deepEqual(index.getByStartNodeId('a'), [sameEndpoints]);
      assert.deepEqual(index.getByEndNodeId('b'), [sameEndpoints]);
      assert.deepEqual(index.getByStartAndEndNodeId('a', 'b'), [sameEndpoints]);
      assert.deepEqual(index.getByStartAndEndNodeId('b', 'a'), [opposite]);
      assert.deepEqual(
        index.propertyHistogram.get('weight')?.get('2')?.toArray(),
        ['same'],
      );
      assert.deepEqual(
        index.propertyHistogram.get('weight')?.get('"2"')?.toArray(),
        ['opposite'],
      );
    });

    it('clears an exhausted endpoint pair and value while keeping the other entries for the same keys', (): void => {
      // given
      const first: Edge = Edge.fromPlain(GraphTestData.edge('first', 'a', 'b'));
      const second: Edge = Edge.fromPlain({
        ...GraphTestData.edge('second', 'a', 'c'),
        properties: { properties: { weight: 3 } },
      });
      const index: EdgeIndex = new EdgeIndex([first, second]);

      // when
      index.remove(first);

      // then
      assert.deepEqual(index.getByStartNodeId('a'), [second]);
      assert.deepEqual(index.getByEndNodeId('b'), []);
      assert.deepEqual(index.getByStartAndEndNodeId('a', 'b'), []);
      assert.deepEqual(index.getByStartAndEndNodeId('a', 'c'), [second]);
      assert.deepEqual(index.propertyHistogram.get('weight')?.toKeyArray(), [
        '3',
      ]);
    });
    it('clears an edge from the endpoint and histogram indexes', (): void => {
      // given
      const edge: Edge = Edge.fromPlain(GraphTestData.edge('e', 'a', 'b'));
      const index: EdgeIndex = new EdgeIndex([edge]);

      // when
      const removed: boolean = index.remove(edge);

      // then
      assert.equal(removed, true);
      assert.equal(index.size, 0);
      assert.deepEqual(index.getByStartAndEndNodeId('a', 'b'), []);
      assert.equal(index.typeHistogram.size, 0);
      assert.equal(index.propertyHistogram.size, 0);
    });
  });

  describe('addGraphEdges', (): void => {
    it('uses cluster endpoints and counts unique inserted edges', (): void => {
      // given
      const sourceNode: ExternalNode = GraphTestData.externalNode('a');
      const target: string = IdHash.create('b');
      const cluster: Node = Node.fromPlain({
        ...GraphTestData.node('cluster'),
        compressed: ['a'],
      });
      const nodes: NodeIndex = new NodeIndex([cluster]);
      const index: EdgeIndex = new EdgeIndex([]);
      const relationship: ExternalEdge = {
        source: sourceNode.source,
        nativeId: 'r',
        type: 'knows',
        startNodeId: 'a',
        endNodeId: 'b',
        properties: {},
        keys: sourceNode.keys,
      };

      // when
      const count: number = index.addGraphEdges(
        [relationship, relationship],
        ElementCreationReason.expand,
        nodes,
      );

      // then
      assert.equal(count, 1);
      const edge: Edge | undefined = index.edges.toArray().at(0);
      assert.ok(edge);
      assert.equal(edge.startNodeId, 'cluster');
      assert.equal(edge.endNodeId, 'db_' + target);
    });
  });

  describe('copy', (): void => {
    it('copies caches independently and releases only the copied compression entries', (): void => {
      // given
      const cluster: Edge = Edge.fromPlain({
        ...GraphTestData.edge('cluster', 'a', 'b'),
        compressed: ['first', 'second'],
      });
      const member: Edge = Edge.fromPlain(
        GraphTestData.edge('first', 'a', 'b'),
      );
      const index: EdgeIndex = new EdgeIndex([cluster]);

      // when
      const copied: EdgeIndex = index.copy();
      const copiedCluster: Edge | null = copied.get('cluster');
      assert.ok(copiedCluster);
      copied.remove(copiedCluster);
      const added: boolean = copied.add(member);

      // then
      assert.notEqual(copiedCluster, cluster);
      assert.equal(added, true);
      assert.equal(index.add(member), false);
      assert.deepEqual(index.getByStartAndEndNodeId('a', 'b'), [cluster]);
      assert.deepEqual(index.typeHistogram.toRecord(), { knows: 2 });
      assert.deepEqual(
        index.propertyHistogram.get('weight')?.get('2')?.toArray(),
        ['cluster'],
      );
      assert.deepEqual(copied.getByStartAndEndNodeId('a', 'b'), [member]);
      assert.deepEqual(copied.typeHistogram.toRecord(), { knows: 1 });
      assert.deepEqual(
        copied.propertyHistogram.get('weight')?.get('2')?.toArray(),
        ['first'],
      );
    });
  });

  describe('reset', (): void => {
    it('clears all lookup indexes and allows previously compressed edges to be added', (): void => {
      // given
      const cluster: Edge = Edge.fromPlain({
        ...GraphTestData.edge('cluster', 'a', 'b'),
        compressed: ['member'],
      });
      const loop: Edge = Edge.fromPlain(GraphTestData.edge('loop', 'a', 'a'));
      const member: Edge = Edge.fromPlain(
        GraphTestData.edge('member', 'a', 'b'),
      );
      const index: EdgeIndex = new EdgeIndex([cluster, loop]);

      // when
      index.reset();

      // then
      assert.equal(index.keys.size, 0);
      assert.deepEqual(index.edgeTypes, []);
      assert.equal(index.typeHistogram.size, 0);
      assert.equal(index.propertyHistogram.size, 0);
      assert.deepEqual(index.getByStartNodeId('a'), []);
      assert.deepEqual(index.getByEndNodeId('b'), []);
      assert.deepEqual(index.getByStartAndEndNodeId('a', 'a'), []);
      assert.equal(index.getByStartOrEndNodeId('a').size, 0);
      assert.equal(index.add(member), true);
    });
  });
});
