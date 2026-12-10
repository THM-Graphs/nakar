import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  int,
  Node as NativeNode,
  Path,
  PathSegment,
  Record as Neo4jRecord,
  type RecordShape,
  Relationship,
} from 'neo4j-driver';
import { SSet } from 'nakar-core/set';
import {
  type ExpandNodePreviewResult,
  type Node,
  type SearchCapabilities,
  type Stats,
  LimitConfig,
  LimitConfigCollectionType,
  LimitConfigType,
  Neo4jAdapter,
  QueryArgument,
  QueryArgumentDataType,
  type QueryResult,
} from 'nakar-core/graph-database';
import { Neo4jTestDelegate } from '../../testing/Neo4jTestDelegate.test';
import { SparqlTestDelegate } from '../../testing/SparqlTestDelegate.test';

describe('Neo4jAdapter', (): void => {
  describe('executeQuery', (): void => {
    it('converts native records and preserves named query parameters', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(['total', 'name'], [int(42), 'Ada']),
        ],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);
      const args: QueryArgument[] = [
        new QueryArgument({
          identifier: 'count',
          value: '2',
          dataType: QueryArgumentDataType.number,
        }),
        new QueryArgument({
          identifier: 'ids',
          value: '["first"]',
          dataType: QueryArgumentDataType.json,
        }),
        new QueryArgument({
          identifier: 'option',
          value: [true],
          dataType: QueryArgumentDataType.json,
        }),
        new QueryArgument({
          identifier: 'name',
          value: 'Ada',
          dataType: QueryArgumentDataType.string,
        }),
      ];

      // when
      const result: QueryResult = await adapter.executeQuery(
        Neo4jTestDelegate.credentials,
        'RETURN $name',
        args,
        new LimitConfig(
          LimitConfigType.preview,
          LimitConfigCollectionType.tableData,
        ),
      );

      // then
      assert.deepEqual(delegate.queries[0]?.parameters, {
        count: 2,
        ids: ['first'],
        option: [true],
        name: 'Ada',
      });
      assert.equal(delegate.queries[0]?.query, 'RETURN $name');
      assert.equal(delegate.queries[0]?.credentials.database, 'test');
      assert.deepEqual(result.tableData[0]?.toRecord(), {
        total: '42',
        name: 'Ada',
      });
      assert.equal(result.nodes.size, 0);
    });

    it('collects path segments and merges keys of repeated graph elements', async (): Promise<void> => {
      // given
      const first: NativeNode = new NativeNode(
        int(1),
        ['Person'],
        { age: int(42) },
        'first',
      );
      const second: NativeNode = new NativeNode(
        int(2),
        ['Person'],
        {},
        'second',
      );
      const nativeEdge: Relationship = new Relationship(
        int(3),
        int(1),
        int(2),
        'KNOWS',
        { weight: int(7) },
        'edge',
        'first',
        'second',
      );
      const path: Path = new Path(first, second, [
        new PathSegment(first, nativeEdge, second),
      ]);
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(
            ['path', 'nodes', 'relationship'],
            [path, [first, second, 1], nativeEdge],
          ),
          new Neo4jRecord(['also'], [first]),
        ],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        Neo4jTestDelegate.credentials,
        'RETURN path',
        [],
        new LimitConfig(
          LimitConfigType.preview,
          LimitConfigCollectionType.graphElements,
        ),
      );

      // then
      assert.equal(result.nodes.size, 2);
      assert.equal(result.relationships.size, 1);
      assert.deepEqual(result.nodes.get('first')?.keys.toArray(), [
        'nodes',
        'also',
      ]);
      assert.equal(result.nodes.get('first')?.properties['age'], 42);
      assert.deepEqual(result.relationships.get('edge')?.keys.toArray(), [
        'relationship',
      ]);
      assert.equal(result.relationships.get('edge')?.properties['weight'], 7);
      assert.equal(result.relationships.get('edge')?.endNodeId, 'second');
      assert.deepEqual(result.tableData, []);
    });

    it('caps table rows at the configured preview limit', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] =>
          Array.from(
            { length: 301 },
            (
              unused: unknown,
              index: number,
            ): Neo4jRecord<RecordShape<string, unknown>> =>
              new Neo4jRecord(['n'], [index]),
          ),
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        Neo4jTestDelegate.credentials,
        'RETURN n',
        [],
        new LimitConfig(
          LimitConfigType.preview,
          LimitConfigCollectionType.tableData,
        ),
      );

      // then
      assert.equal(result.limitReached, true);
      assert.equal(result.tableData.length, 300);
      assert.equal(result.tableData.at(-1)?.get('n'), 299);
    });

    it('rejects credentials for an unrelated adapter', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // then
      await assert.rejects(
        adapter.executeQuery(
          SparqlTestDelegate.credentials,
          'RETURN 1',
          [],
          new LimitConfig(
            LimitConfigType.preview,
            LimitConfigCollectionType.tableData,
          ),
        ),
        /Neo4j or Ramen credentials are required/,
      );
      assert.equal(delegate.queries.length, 0);
    });

    it('propagates the original delegate error', async (): Promise<void> => {
      // given
      const error: Error = new Error('query failed');
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => {
          throw error;
        },
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // then
      await assert.rejects(
        adapter.executeQuery(
          Neo4jTestDelegate.credentials,
          'RETURN 1',
          [],
          new LimitConfig(
            LimitConfigType.preview,
            LimitConfigCollectionType.tableData,
          ),
        ),
        (caught: unknown): boolean => caught === error,
      );
    });
  });

  describe('getStats', (): void => {
    it('maps database counts and removes duplicate labels and relationship types', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (query: string): Neo4jRecord<RecordShape<string, unknown>>[] => {
          if (query.includes('db.labels')) {
            return [
              new Neo4jRecord(['label'], ['Person']),
              new Neo4jRecord(['label'], ['Person']),
            ];
          }
          if (query.includes('db.relationshipTypes')) {
            return [new Neo4jRecord(['relationshipType'], ['KNOWS'])];
          }
          if (query.includes('nodeCount')) {
            return [new Neo4jRecord(['nodeCount'], [int(24)])];
          }
          return [new Neo4jRecord(['relationshipCount'], [int(8)])];
        },
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      const stats: Stats = await adapter.getStats(
        Neo4jTestDelegate.credentials,
      );

      // then
      assert.equal(stats.nodeCount, 24);
      assert.equal(stats.relCount, 8);
      assert.equal(stats.labelCount, 1);
      assert.equal(stats.relTypeCount, 1);
      assert.match(stats.labels?.[0]?.exploreQuery ?? '', /Person/);
      assert.match(stats.rels?.[0]?.exploreQuery ?? '', /KNOWS/);
    });

    it('rejects when the count query returns no record', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // then
      await assert.rejects(
        adapter.getStats(Neo4jTestDelegate.credentials),
        /Unable to get node count/,
      );
    });
  });

  describe('getSearchCapabilities', (): void => {
    it('merges online node indexes and ignores offline and relationship indexes', async (): Promise<void> => {
      // given
      const columns: string[] = [
        'state',
        'type',
        'entityType',
        'labelsOrTypes',
        'properties',
      ];
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(columns, [
            'ONLINE',
            'RANGE',
            'NODE',
            ['Person'],
            ['name'],
          ]),
          new Neo4jRecord(columns, [
            'ONLINE',
            'RANGE',
            'NODE',
            ['Person'],
            ['email'],
          ]),
          new Neo4jRecord(columns, [
            'ONLINE',
            'TEXT',
            'NODE',
            ['Person'],
            ['bio'],
          ]),
          new Neo4jRecord(columns, [
            'POPULATING',
            'TEXT',
            'NODE',
            ['Person'],
            ['hidden'],
          ]),
          new Neo4jRecord(columns, [
            'ONLINE',
            'TEXT',
            'RELATIONSHIP',
            ['KNOWS'],
            ['hidden'],
          ]),
        ],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      const capabilities: SearchCapabilities =
        await adapter.getSearchCapabilities(Neo4jTestDelegate.credentials);

      // then
      assert.equal(capabilities.canExactMatchNativeId, true);
      assert.deepEqual(
        capabilities.exactMatchNodeProperties.get('Person')?.toArray(),
        ['name', 'email'],
      );
      assert.deepEqual(
        capabilities.fuzzyMatchNodeProperties.get('Person')?.toArray(),
        ['bio'],
      );
      assert.equal(capabilities.fuzzyMatchNodeProperties.has('KNOWS'), false);
    });
  });

  describe('search', (): void => {
    it('combines indexed exact and fuzzy matches and keeps the term parameterized', async (): Promise<void> => {
      // given
      const columns: string[] = [
        'state',
        'type',
        'entityType',
        'labelsOrTypes',
        'properties',
      ];
      const node: NativeNode = new NativeNode(
        int(1),
        ['Person'],
        { name: 'Ada' },
        'first',
      );
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (query: string): Neo4jRecord<RecordShape<string, unknown>>[] =>
          query === 'SHOW INDEXES'
            ? [
                new Neo4jRecord(columns, [
                  'ONLINE',
                  'RANGE',
                  'NODE',
                  ['Person'],
                  ['name'],
                ]),
                new Neo4jRecord(columns, [
                  'ONLINE',
                  'TEXT',
                  'NODE',
                  ['Person'],
                  ['bio'],
                ]),
              ]
            : [new Neo4jRecord(['n'], [node])],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      const result: Node[] = await adapter.search(
        Neo4jTestDelegate.credentials,
        'Ada',
      );

      // then
      assert.equal(result[0]?.nativeId, 'first');
      const query: string = delegate.queries[1]?.query ?? '';
      assert.match(query, /elementId\(n\) = \$searchTerm/);
      assert.match(query, /name` = \$searchTerm/);
      assert.match(query, /bio` CONTAINS \$searchTerm/);
      assert.doesNotMatch(query, /Ada/);
      assert.deepEqual(delegate.queries[1]?.parameters, { searchTerm: 'Ada' });
    });
  });

  describe('expandNodePreview', (): void => {
    it('maps grouped counts into label and relationship preview entries', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (query: string): Neo4jRecord<RecordShape<string, unknown>>[] =>
          query.includes('AS rcount')
            ? [new Neo4jRecord(['rtype', 'rcount'], ['KNOWS', int(3)])]
            : [new Neo4jRecord(['label', 'lcount'], ['Person', int(2)])],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      const result: ExpandNodePreviewResult = await adapter.expandNodePreview(
        Neo4jTestDelegate.credentials,
        new SSet<string>(['first']),
      );

      // then
      assert.equal(result.labels[0]?.identificator, 'Person');
      assert.equal(result.labels[0]?.count, 2);
      assert.equal(result.relationships[0]?.identificator, 'KNOWS');
      assert.equal(result.relationships[0]?.count, 3);
      assert.equal(delegate.queries.length, 2);
    });
  });

  describe('expandNode', (): void => {
    it('passes relationship and label filters as parameters', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.expandNode(
        Neo4jTestDelegate.credentials,
        new SSet<string>(['first']),
        {
          relationships: new SSet<string>(['KNOWS']),
          labels: new SSet<string>(['Person']),
        },
      );

      // then
      assert.deepEqual(delegate.queries[0]?.parameters, {
        nodeIds: ['first'],
        relationships: ['KNOWS'],
        labels: ['Person'],
      });
      assert.match(delegate.queries[0]?.query ?? '', /LIMIT 5000/);
    });

    it('uses the preview limit when expanding without filters', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.expandNode(
        Neo4jTestDelegate.credentials,
        new SSet<string>(['first']),
        null,
      );

      // then
      assert.deepEqual(delegate.queries[0]?.parameters, { nodeIds: ['first'] });
      assert.match(delegate.queries[0]?.query ?? '', /LIMIT 300/);
    });
  });

  describe('testConnection', (): void => {
    it('uses a one-row query as a connection probe', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.testConnection(Neo4jTestDelegate.credentials);

      // then
      assert.match(delegate.queries[0]?.query ?? '', /LIMIT 1/);
    });
  });

  describe('shutdown', (): void => {
    it('releases the delegate resources', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.shutdown();

      // then
      assert.equal(delegate.shutdownCount, 1);
    });
  });

  describe('loadConnectingRelationships', (): void => {
    it('passes selected IDs as parameters', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.loadConnectingRelationships(
        Neo4jTestDelegate.credentials,
        new SSet<string>(['first', 'second']),
      );

      // then
      assert.match(delegate.queries[0]?.query ?? '', /additionalRelationship/);
      assert.deepEqual(delegate.queries[0]?.parameters['existingNodeIds'], [
        'first',
        'second',
      ]);
    });
  });

  describe('findNodeByNativeId', (): void => {
    it('passes selected IDs as parameters', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.findNodeByNativeId(Neo4jTestDelegate.credentials, 'first');

      // then
      assert.match(delegate.queries[0]?.query ?? '', /elementId/);
      assert.deepEqual(delegate.queries[0]?.parameters['id'], 'first');
    });
  });

  describe('findRelationshipsByIds', (): void => {
    it('passes selected IDs as parameters', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.findRelationshipsByIds(Neo4jTestDelegate.credentials, [
        'edge',
      ]);

      // then
      assert.match(delegate.queries[0]?.query ?? '', /elementId/);
      assert.deepEqual(delegate.queries[0]?.parameters['relationshipIds'], [
        'edge',
      ]);
    });
  });

  describe('findShortestPath', (): void => {
    it('passes selected IDs as parameters', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.findShortestPath(
        Neo4jTestDelegate.credentials,
        new SSet<string>(['first', 'second']),
      );

      // then
      assert.match(delegate.queries[0]?.query ?? '', /allShortestPaths/);
      assert.deepEqual(delegate.queries[0]?.parameters['nodeIds'], [
        'first',
        'second',
      ]);
    });
  });

  describe('expandClusterNode', (): void => {
    it('passes selected IDs as parameters', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const adapter: Neo4jAdapter = new Neo4jAdapter(delegate);

      // when
      await adapter.expandClusterNode(
        Neo4jTestDelegate.credentials,
        new SSet<string>(['first']),
        new SSet<string>(['second']),
      );

      // then
      assert.match(delegate.queries[0]?.query ?? '', /MATCH/);
      assert.deepEqual(delegate.queries[0]?.parameters['nodeIds'], ['first']);
    });
  });
});
