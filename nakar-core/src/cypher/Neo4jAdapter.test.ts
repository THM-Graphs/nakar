import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Node, Path, Relationship, int } from 'neo4j-driver';
import type { DatabaseSource } from '../database/DatabaseSource';
import type {
  CypherRow,
  GraphSourceDelegate,
} from '../database/GraphSourceDelegate';
import type { DatabaseSearchCapabilities } from '../database/DatabaseSearch';
import type { GraphRequest } from '../database/GraphRequest';
import type { NodeData } from '../graph/NodeData';
import type { QueryResult } from '../database/QueryResult';
import { graphLimit } from '../database/DatabaseAdapter';
import { Neo4jAdapter } from './Neo4jAdapter';

async function* rows<T>(...items: T[]): AsyncIterable<T> {
  await Promise.resolve();
  yield* items;
}

function delegate(
  overrides: Partial<GraphSourceDelegate> = {},
): GraphSourceDelegate {
  const unexpected = (): Promise<never> =>
    Promise.reject(new Error('Unexpected query'));
  return {
    executeCypher: unexpected,
    executeSparqlGraph: unexpected,
    executeSparqlBindings: unexpected,
    ...overrides,
  };
}

function queryRequest(
  query: string | null,
  isTableQuery: boolean = false,
): Extract<GraphRequest, { type: 'query' }> {
  return {
    type: 'query',
    query: { sourceId: 'source', query, isTableQuery },
    arguments: { limit: 10 },
  };
}

function adapter(queries: GraphSourceDelegate = delegate()): Neo4jAdapter {
  const source: DatabaseSource = {
    type: 'neo4j',
    id: 'source',
    title: 'Graph',
  };
  return new Neo4jAdapter(source, queries, { random: (): number => 0 });
}

describe('Neo4jAdapter', (): void => {
  describe('constructor', (): void => {
    it('accepts a source, query delegate, and random delegate', (): void => {
      assert.ok(adapter() instanceof Neo4jAdapter);
    });
  });

  describe('execute', (): void => {
    it('normalizes graph values, paths, duplicate elements, and named query columns', async (): Promise<void> => {
      const start: Node = new Node(
        int(1),
        ['Person'],
        {
          safe: int(42),
          large: int('9007199254740992'),
          date: new Date('2024-01-02T03:04:05.000Z'),
          values: [int(7), Infinity, { enabled: true }, undefined],
          nested: { value: 3n, absent: undefined },
          unsupported: undefined,
          unsupportedSymbol: Symbol('unsupported'),
        },
        'a',
      );
      const end: Node = new Node(int(2), ['Place'], {}, 'b');
      const relationship: Relationship = new Relationship(
        int(5),
        int(1),
        int(2),
        'VISITED',
        { since: 2020 },
        'ab',
        'a',
        'b',
      );
      const path: Path = new Path(start, end, [{ start, end, relationship }]);
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(
              rows<CypherRow>({
                first: start,
                again: start,
                relation: relationship,
                path,
                values: [end, relationship],
                ignored: 'not a graph value',
              }),
            ),
        }),
      ).execute(queryRequest('RETURN a, b'));

      assert.equal(result.nodes.length, 2);
      assert.equal(result.edges.length, 1);
      assert.deepEqual(result.nodes[0].namesInQuery, ['first', 'again']);
      assert.deepEqual(result.nodes[0].properties, {
        safe: 42,
        large: '9007199254740992',
        date: '2024-01-02T03:04:05.000Z',
        values: [7, null, { enabled: true }, null],
        nested: { value: '3', absent: null },
        unsupported: null,
        unsupportedSymbol: null,
      });
      assert.equal(result.edges[0].type, 'VISITED');
      assert.deepEqual(result.edges[0].namesInQuery, ['relation', 'values']);
      assert.equal(result.edges[0].startNativeNodeId, 'a');
      assert.equal(result.edges[0].endNativeNodeId, 'b');
      assert.equal(result.limitReached, false);
    });

    it('converts table integers to text and fills no graph elements', async (): Promise<void> => {
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows<CypherRow>({ count: int(42), missing: null })),
        }),
      ).execute(queryRequest('RETURN count(*)', true));

      assert.deepEqual(result.table, [{ count: '42', missing: null }]);
      assert.deepEqual(result.nodes, []);
      assert.deepEqual(result.edges, []);
      assert.equal(result.limitReached, false);
    });

    it('builds Cypher for every graph request and rejects invalid requests', async (): Promise<void> => {
      const calls: {
        text: string;
        parameters: Readonly<Record<string, unknown>>;
      }[] = [];
      const source: Neo4jAdapter = adapter(
        delegate({
          executeCypher: (
            sourceId: string,
            text: string,
            parameters: Readonly<Record<string, unknown>>,
          ): Promise<AsyncIterable<CypherRow>> => {
            calls.push({ text, parameters });
            return Promise.resolve(rows<CypherRow>());
          },
        }),
      );
      const requests: GraphRequest[] = [
        { type: 'node', nativeIds: ['node-1'] },
        { type: 'relationships', nativeIds: ['edge-1'] },
        { type: 'connect', nativeIds: ['node-1', 'node-2'] },
        { type: 'shortestPath', nativeIds: ['node-1', 'node-2'] },
        {
          type: 'expand',
          nativeIds: ['node-1'],
          neighborIds: ['node-2'],
          cluster: true,
          limit: null,
        },
        {
          type: 'expand',
          nativeIds: ['node-1'],
          neighborIds: [],
          cluster: false,
          limit: { labels: ['Person'], relationships: ['KNOWS'] },
        },
        {
          type: 'expand',
          nativeIds: ['node-1'],
          neighborIds: [],
          cluster: false,
          limit: null,
        },
      ];

      for (const request of requests) {
        await source.execute(request);
      }

      assert.equal(calls.length, requests.length);
      assert.match(calls[0].text, /elementId\(n\) = \$id/u);
      assert.deepEqual(calls[0].parameters, { id: 'node-1' });
      assert.match(calls[1].text, /elementId\(r\) IN \$relationshipIds/u);
      assert.match(calls[2].text, /elementId\(a\) IN \$nodeIds/u);
      assert.match(calls[3].text, /allShortestPaths/u);
      assert.match(calls[4].text, /neighbors/u);
      assert.deepEqual(calls[5].parameters, {
        nodeIds: ['node-1'],
        labels: ['Person'],
        relationships: ['KNOWS'],
      });
      assert.match(calls[6].text, /LIMIT 300/u);
      await assert.rejects(
        source.execute({ type: 'node', nativeIds: [] }),
        /single native node ID/u,
      );
      await assert.rejects(
        source.execute({ type: 'node', nativeIds: ['one', 'two'] }),
        /single native node ID/u,
      );
      await assert.rejects(
        source.execute(queryRequest(null)),
        /query is missing/u,
      );
    });

    it('stops collecting a path when the graph limit is reached', async (): Promise<void> => {
      const segmentCount: number = Math.ceil((graphLimit - 1) / 2);
      const nodes: Node[] = Array.from(
        { length: segmentCount + 1 },
        (value: undefined, index: number): Node =>
          new Node(int(index), ['Node'], {}, 'node-' + index),
      );
      const segments: {
        start: Node;
        end: Node;
        relationship: Relationship;
      }[] = nodes
        .slice(1)
        .map(
          (
            end: Node,
            index: number,
          ): { start: Node; end: Node; relationship: Relationship } => {
            const start: Node = nodes[index];
            const relationship: Relationship = new Relationship(
              int(index),
              int(index),
              int(index + 1),
              'LINK',
              {},
              'relationship-' + index,
              start.elementId,
              end.elementId,
            );
            return { start, end, relationship };
          },
        );
      const path: Path = new Path(nodes[0], nodes[segmentCount], segments);
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows<CypherRow>({ path })),
        }),
      ).execute(queryRequest('RETURN path'));

      assert.ok(result.nodes.length + result.edges.length >= graphLimit);
      assert.equal(result.limitReached, true);
    });

    it('stops collecting an array when the graph limit is reached', async (): Promise<void> => {
      const nodes: Node[] = Array.from(
        { length: graphLimit },
        (value: undefined, index: number): Node =>
          new Node(int(index), ['Node'], {}, 'node-' + index),
      );
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows<CypherRow>({ nodes })),
        }),
      ).execute(queryRequest('RETURN nodes'));

      assert.equal(result.nodes.length, graphLimit);
      assert.equal(result.limitReached, true);
    });
  });

  describe('getSearchCapabilities', (): void => {
    it('collects online node range and text indexes and skips unsupported rows', async (): Promise<void> => {
      const result: DatabaseSearchCapabilities = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(
              rows<CypherRow>(
                {
                  state: 'ONLINE',
                  entityType: 'NODE',
                  type: 'RANGE',
                  labelsOrTypes: ['Person'],
                  properties: ['name', 7, 'age'],
                },
                {
                  state: 'ONLINE',
                  entityType: 'NODE',
                  type: 'TEXT',
                  labelsOrTypes: ['Person', 'Place'],
                  properties: ['description'],
                },
                {
                  state: 'POPULATING',
                  entityType: 'NODE',
                  type: 'RANGE',
                  labelsOrTypes: ['Hidden'],
                  properties: ['name'],
                },
                {
                  state: 'ONLINE',
                  entityType: 'RELATIONSHIP',
                  type: 'RANGE',
                  labelsOrTypes: ['KNOWS'],
                  properties: ['since'],
                },
                {
                  state: 'ONLINE',
                  entityType: 'NODE',
                  type: 'LOOKUP',
                  labelsOrTypes: ['Other'],
                  properties: ['name'],
                },
                {
                  state: 'ONLINE',
                  entityType: 'NODE',
                  type: 'RANGE',
                  labelsOrTypes: 'invalid',
                  properties: ['name'],
                },
              ),
            ),
        }),
      ).getSearchCapabilities();

      assert.equal(result.canExactMatchNativeId, true);
      assert.equal(result.canExactMatchLabel, false);
      assert.deepEqual(result.exactMatchNodeProperties, {
        ['Person']: ['name', 'age'],
      });
      assert.deepEqual(result.fuzzyMatchNodeProperties, {
        ['Person']: ['description'],
        ['Place']: ['description'],
      });
      assert.deepEqual(result.special, []);
    });
  });

  describe('search', (): void => {
    it('trims input and searches native IDs and escaped indexed properties', async (): Promise<void> => {
      const queries: string[] = [];
      const found: Node = new Node(
        int(1),
        ['Person'],
        { name: 'Ada' },
        'node-1',
      );
      const source: Neo4jAdapter = adapter(
        delegate({
          executeCypher: (
            sourceId: string,
            text: string,
            parameters: Readonly<Record<string, unknown>>,
          ): Promise<AsyncIterable<CypherRow>> => {
            queries.push(text);
            if (text === 'SHOW INDEXES') {
              return Promise.resolve(
                rows<CypherRow>(
                  {
                    state: 'ONLINE',
                    entityType: 'NODE',
                    type: 'RANGE',
                    labelsOrTypes: ['Per`son'],
                    properties: ['name'],
                  },
                  {
                    state: 'ONLINE',
                    entityType: 'NODE',
                    type: 'TEXT',
                    labelsOrTypes: ['Place'],
                    properties: ['description'],
                  },
                ),
              );
            }
            assert.deepEqual(parameters, { searchTerm: 'Ada' });
            return Promise.resolve(rows<CypherRow>({ node: found }));
          },
        }),
      );

      assert.deepEqual(await source.search('   '), []);
      const result: NodeData[] = await source.search(' Ada ');
      assert.equal(result.length, 1);
      assert.equal(result[0].nativeId, 'node-1');
      assert.equal(queries.length, 2);
      assert.match(queries[1], /elementId\(n\) = \$searchTerm/u);
      assert.match(
        queries[1],
        /MATCH \(n:`Per``son`\).*n\.`name` = \$searchTerm/su,
      );
      assert.match(queries[1], /n\.`description` CONTAINS \$searchTerm/u);
    });
  });

  describe('expandNodePreview', (): void => {
    it('returns an empty preview without querying and ignores invalid counts', async (): Promise<void> => {
      let calls: number = 0;
      const source: Neo4jAdapter = adapter(
        delegate({
          executeCypher: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<CypherRow>> => {
            calls += 1;
            const result: CypherRow[] = text.includes('UNWIND labels')
              ? [
                  { id: 'Person', count: '2' },
                  { id: 'NoCount', count: null },
                  { id: 'Broken', count: 'not-a-number' },
                  { id: 'Empty', count: '0' },
                  { id: 7, count: '1' },
                ]
              : [{ id: 'KNOWS', count: 3 }];
            return Promise.resolve(rows<CypherRow>(...result));
          },
        }),
      );

      assert.deepEqual(await source.expandNodePreview([]), {
        labels: [],
        relationships: [],
      });
      assert.equal(calls, 0);
      assert.deepEqual(await source.expandNodePreview(['node-1']), {
        labels: [{ id: 'Person', title: 'Person', count: 2 }],
        relationships: [{ id: 'KNOWS', title: 'KNOWS', count: 3 }],
      });
      assert.equal(calls, 2);
    });
  });
});
