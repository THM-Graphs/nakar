import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DatabaseType,
  type Configuration,
  type Node as ExternalNode,
  type NodeConfiguration,
} from 'nakar-core/graph-database';
import { ElementCreationReason, Node, NodeIndex } from './index';
import { GraphTestData } from './testing/GraphTestData.test';

describe('NodeIndex', (): void => {
  describe('addGraphNode', (): void => {
    it('resolves links and matching images with encoded property values', (): void => {
      // given
      const index: NodeIndex = new NodeIndex([]);
      const external: ExternalNode = GraphTestData.externalNode('n');
      const link: NodeConfiguration = {
        type: 'link',
        label: 'person',
        property: 'name',
        linkTemplate: 'https://example.org/person/{{value}}',
        urlEncode: true,
      };
      const image: NodeConfiguration = {
        ...link,
        type: 'image',
        linkTemplate: 'https://example.org/image/{{value}}',
        valueRegex: '^Ada',
      };
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [link, image],
      };

      // when
      const node: Node | null = index.addGraphNode(
        external,
        ElementCreationReason.query,
        configuration,
      );

      // then
      assert.ok(node);
      assert.equal(
        node.url?.href,
        'https://example.org/person/Ada%20%2F%20Lovelace',
      );
      assert.equal(
        node.coverImageUrl?.href,
        'https://example.org/image/Ada%20%2F%20Lovelace',
      );
      assert.deepEqual(index.getBySource('db').toArray(), [node]);
      assert.deepEqual(index.getByLabel('person').toArray(), [node]);
      assert.deepEqual(
        index.propertyHistogram
          .get('name')
          ?.get(JSON.stringify('Ada / Lovelace'))
          ?.toArray(),
        [node.id],
      );
    });
    it('ignores link rules for a different label', (): void => {
      // given
      const index: NodeIndex = new NodeIndex([]);
      const external: ExternalNode = GraphTestData.externalNode('n');
      const rule: NodeConfiguration = {
        type: 'link',
        label: 'person',
        property: 'name',
        linkTemplate: 'https://example.org/{{value}}',
        urlEncode: true,
      };
      const configuredRule: NodeConfiguration = { ...rule, label: 'Place' };
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [configuredRule],
      };

      // when
      const node: Node | null = index.addGraphNode(
        external,
        ElementCreationReason.query,
        configuration,
      );

      // then
      assert.ok(node);
      assert.equal(node.url, null);
      assert.equal(node.coverImageUrl, null);
    });
    it('ignores link rules for missing properties', (): void => {
      // given
      const index: NodeIndex = new NodeIndex([]);
      const external: ExternalNode = GraphTestData.externalNode('n');
      const rule: NodeConfiguration = {
        type: 'link',
        label: 'person',
        property: 'name',
        linkTemplate: 'https://example.org/{{value}}',
        urlEncode: true,
      };
      const configuredRule: NodeConfiguration = {
        ...rule,
        property: 'missing',
      };
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [configuredRule],
      };

      // when
      const node: Node | null = index.addGraphNode(
        external,
        ElementCreationReason.query,
        configuration,
      );

      // then
      assert.ok(node);
      assert.equal(node.url, null);
      assert.equal(node.coverImageUrl, null);
    });
    it('ignores link rules with malformed URLs', (): void => {
      // given
      const index: NodeIndex = new NodeIndex([]);
      const external: ExternalNode = GraphTestData.externalNode('n');
      const rule: NodeConfiguration = {
        type: 'link',
        label: 'person',
        property: 'name',
        linkTemplate: 'https://example.org/{{value}}',
        urlEncode: true,
      };
      const configuredRule: NodeConfiguration = {
        ...rule,
        linkTemplate: 'invalid',
      };
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [configuredRule],
      };

      // when
      const node: Node | null = index.addGraphNode(
        external,
        ElementCreationReason.query,
        configuration,
      );

      // then
      assert.ok(node);
      assert.equal(node.url, null);
      assert.equal(node.coverImageUrl, null);
    });
    it('ignores malformed templates when adding nodes', (): void => {
      const index: NodeIndex = new NodeIndex([]);
      const link: NodeConfiguration = {
        type: 'link',
        label: 'person',
        property: 'name',
        linkTemplate: '{{',
        urlEncode: true,
      };
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [
          link,
          { ...link, type: 'image', valueRegex: null },
        ],
      };

      const node: Node | null = index.addGraphNode(
        GraphTestData.externalNode('n'),
        ElementCreationReason.query,
        configuration,
      );

      assert.ok(node);
      assert.equal(node.url, null);
      assert.equal(node.coverImageUrl, null);
    });

    it('ignores images with nonmatching expressions', (): void => {
      // given
      const index: NodeIndex = new NodeIndex([]);
      const external: ExternalNode = GraphTestData.externalNode('n');
      const rule: NodeConfiguration = {
        type: 'image',
        label: 'person',
        property: 'name',
        linkTemplate: 'https://example.org/{{value}}',
        urlEncode: true,
        valueRegex: null,
      };
      const configuredRule: NodeConfiguration = {
        ...rule,
        valueRegex: '^Grace',
      };
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [configuredRule],
      };

      // when
      const node: Node | null = index.addGraphNode(
        external,
        ElementCreationReason.query,
        configuration,
      );

      // then
      assert.ok(node);
      assert.equal(node.url, null);
      assert.equal(node.coverImageUrl, null);
    });
    it('ignores images with invalid expressions', (): void => {
      // given
      const index: NodeIndex = new NodeIndex([]);
      const external: ExternalNode = GraphTestData.externalNode('n');
      const rule: NodeConfiguration = {
        type: 'image',
        label: 'person',
        property: 'name',
        linkTemplate: 'https://example.org/{{value}}',
        urlEncode: true,
        valueRegex: null,
      };
      const configuredRule: NodeConfiguration = { ...rule, valueRegex: '[' };
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [configuredRule],
      };

      // when
      const node: Node | null = index.addGraphNode(
        external,
        ElementCreationReason.query,
        configuration,
      );

      // then
      assert.ok(node);
      assert.equal(node.url, null);
      assert.equal(node.coverImageUrl, null);
    });
    it('rejects a node hidden inside a cluster', (): void => {
      // given
      const cluster: Node = Node.fromPlain({
        ...GraphTestData.node('cluster'),
        compressed: ['n'],
      });
      const index: NodeIndex = new NodeIndex([cluster]);
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [],
      };

      // when
      const node: Node | null = index.addGraphNode(
        GraphTestData.externalNode('n'),
        ElementCreationReason.query,
        configuration,
      );

      // then
      assert.equal(node, null);
      assert.equal(
        index.getClusterNodeForCompressedNativeId('db', 'n'),
        cluster,
      );
    });
  });
  describe('addGraphNodes', (): void => {
    it('indexes distinct nodes and ignores duplicates', (): void => {
      // given
      const index: NodeIndex = new NodeIndex([]);
      const nodes: ExternalNode[] = [
        GraphTestData.externalNode('a'),
        GraphTestData.externalNode('b'),
        GraphTestData.externalNode('a'),
      ];
      const configuration: Configuration = {
        databaseType: DatabaseType.neo4j,
        nodeConfigurations: [],
      };

      // when
      index.addGraphNodes(nodes, ElementCreationReason.query, configuration);

      // then
      assert.equal(index.size, 2);
      assert.equal(index.labelIndex.labelCount('person'), 2);
    });
  });
  describe('remove', (): void => {
    it('removes the indexed node when given a copy', (): void => {
      const node: Node = Node.fromPlain(GraphTestData.node('a'));
      const index: NodeIndex = new NodeIndex([node]);

      assert.equal(index.remove(node.copy()), true);

      assert.equal(index.get(node.id), null);
      assert.deepEqual(index.getByLabel('person').toArray(), []);
    });

    it('removes the source after removing its last node by copy', (): void => {
      const node: Node = Node.fromPlain(GraphTestData.node('a'));
      const other: Node = Node.fromPlain({
        ...GraphTestData.node('b'),
        sourceId: 'other',
      });
      const index: NodeIndex = new NodeIndex([node, other]);
      assert.deepEqual(index.getBySource(node.sourceId).toArray(), [node]);

      assert.equal(index.remove(node.copy()), true);

      assert.deepEqual(index.getBySource(node.sourceId).toArray(), []);
      assert.deepEqual(index.getSources().toArray(), [other.sourceId]);
      assert.deepEqual(index.getBySource(other.sourceId).toArray(), [other]);
    });

    it('returns false when the node has already been removed', (): void => {
      const node: Node = Node.fromPlain(GraphTestData.node('a'));
      const index: NodeIndex = new NodeIndex([node]);

      assert.equal(index.remove(node), true);
      assert.equal(index.remove(node), false);
    });

    it('keeps shared buckets and removes the exhausted property value', (): void => {
      // given
      const first: Node = Node.fromPlain({
        ...GraphTestData.node('a'),
        properties: { properties: { code: 1, rank: 2 } },
      });
      const second: Node = Node.fromPlain({
        ...GraphTestData.node('b'),
        properties: { properties: { code: 1, rank: 3 } },
      });
      const third: Node = Node.fromPlain({
        ...GraphTestData.node('c'),
        sourceId: 'other',
        properties: { properties: { code: 2 } },
      });
      const index: NodeIndex = new NodeIndex([first, second, third]);

      // when
      index.remove(first);

      // then
      assert.deepEqual(index.getByLabel('person').toArray(), [second, third]);
      assert.deepEqual(index.getBySource('db').toArray(), [second]);
      assert.equal(index.labelIndex.labelCount('person'), 2);
      assert.deepEqual(
        index.propertyHistogram.get('code')?.get('1')?.toArray(),
        ['b'],
      );
      assert.deepEqual(
        index.propertyHistogram.get('code')?.get('2')?.toArray(),
        ['c'],
      );
      assert.deepEqual(index.propertyHistogram.get('rank')?.toKeyArray(), [
        '3',
      ]);
    });

    it('releases compressed native IDs only for the removed cluster source', (): void => {
      // given
      const cluster: Node = Node.fromPlain({
        ...GraphTestData.node('cluster'),
        compressed: ['member'],
      });
      const other: Node = Node.fromPlain({
        ...GraphTestData.node('otherCluster'),
        sourceId: 'other',
        compressed: ['member'],
      });
      const member: Node = Node.fromPlain(GraphTestData.node('member'));
      const index: NodeIndex = new NodeIndex([cluster, other]);
      assert.equal(index.add(member), false);

      // when
      index.remove(cluster);
      const added: boolean = index.add(member);

      // then
      assert.equal(added, true);
      assert.equal(
        index.getClusterNodeForCompressedNativeId('db', 'member'),
        null,
      );
      assert.equal(
        index.getClusterNodeForCompressedNativeId('other', 'member'),
        other,
      );
      assert.deepEqual(index.getBySource('db').toArray(), [member]);
    });
    it('clears secondary indexes for a removed node', (): void => {
      // given
      const node: Node = Node.fromPlain(GraphTestData.node('n'));
      const index: NodeIndex = new NodeIndex([node]);

      // when
      const removed: boolean = index.remove(node.id);

      // then
      assert.equal(removed, true);
      assert.equal(index.get(node.id), null);
      assert.equal(index.getByLabel('person').size, 0);
      assert.equal(index.getBySource('db').size, 0);
      assert.equal(index.propertyHistogram.size, 0);
    });
    it('returns false for an unknown node', (): void => {
      // given
      const index: NodeIndex = new NodeIndex([]);

      // when
      const removed: boolean = index.remove('missing');

      // then
      assert.equal(removed, false);
    });
  });

  describe('propertyHistogram', (): void => {
    it('keeps values with different types in distinct buckets', (): void => {
      // given
      const numeric: Node = Node.fromPlain({
        ...GraphTestData.node('a'),
        properties: { properties: { code: 4 } },
      });
      const textual: Node = Node.fromPlain({
        ...GraphTestData.node('b'),
        properties: { properties: { code: '4' } },
      });
      const missing: Node = Node.fromPlain({
        ...GraphTestData.node('c'),
        properties: { properties: { code: null } },
      });

      // when
      const index: NodeIndex = new NodeIndex([numeric, textual, missing]);

      // then
      assert.deepEqual(index.propertyHistogram.get('code')?.toKeyArray(), [
        '4',
        '"4"',
        'null',
      ]);
      assert.deepEqual(
        index.propertyHistogram.get('code')?.get('4')?.toArray(),
        ['a'],
      );
      assert.deepEqual(
        index.propertyHistogram.get('code')?.get('"4"')?.toArray(),
        ['b'],
      );
      assert.deepEqual(
        index.propertyHistogram.get('code')?.get('null')?.toArray(),
        ['c'],
      );
    });
  });

  describe('copy', (): void => {
    it('rebuilds independent property, label, source and cluster indexes', (): void => {
      // given
      const cluster: Node = Node.fromPlain({
        ...GraphTestData.node('cluster'),
        compressed: ['member'],
      });
      const index: NodeIndex = new NodeIndex([cluster]);

      // when
      const copied: NodeIndex = index.copy();
      const copiedCluster: Node | null =
        copied.getClusterNodeForCompressedNativeId('db', 'member');
      assert.ok(copiedCluster);
      copied.remove(copiedCluster);

      // then
      assert.notEqual(copiedCluster, cluster);
      assert.equal(copiedCluster.id, cluster.id);
      assert.equal(copied.getBySource('db').size, 0);
      assert.equal(copied.labelIndex.labelCount('person'), 0);
      assert.equal(copied.propertyHistogram.size, 0);
      assert.equal(
        index.getClusterNodeForCompressedNativeId('db', 'member'),
        cluster,
      );
      assert.deepEqual(index.getBySource('db').toArray(), [cluster]);
      assert.equal(index.labelIndex.labelCount('person'), 1);
      assert.deepEqual(
        index.propertyHistogram.get('name')?.get('"cluster"')?.toArray(),
        ['cluster'],
      );
    });
  });

  describe('reset', (): void => {
    it('clears cached lookups and allows a previously compressed node to be added', (): void => {
      // given
      const cluster: Node = Node.fromPlain({
        ...GraphTestData.node('cluster'),
        compressed: ['member'],
      });
      const index: NodeIndex = new NodeIndex([
        cluster,
        Node.fromPlain(GraphTestData.node('other')),
      ]);
      const member: Node = Node.fromPlain(GraphTestData.node('member'));

      // when
      index.reset();

      // then
      assert.equal(index.keys.size, 0);
      assert.equal(index.getByLabel('person').size, 0);
      assert.equal(index.getSources().size, 0);
      assert.equal(index.labelIndex.histogram.size, 0);
      assert.equal(index.labelIndex.sources('person').size, 0);
      assert.equal(index.propertyHistogram.size, 0);
      assert.equal(
        index.getClusterNodeForCompressedNativeId('db', 'member'),
        null,
      );
      assert.equal(index.add(member), true);
    });
  });
});
