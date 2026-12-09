import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Node, Relationship, int } from 'neo4j-driver';
import type { DatabaseSource } from '../database/DatabaseSource';
import type {
  CypherRow,
  GraphSourceDelegate,
} from '../database/GraphSourceDelegate';
import type { QueryResult } from '../database/QueryResult';
import type { EdgeData } from '../graph/EdgeData';
import type { NodeData } from '../graph/NodeData';
import { RamenAdapter } from './RamenAdapter';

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

function adapter(
  queries: GraphSourceDelegate = delegate(),
  edgeTitleRules: {
    annotationType: string;
    titleProperty?: string | null;
  }[] = [{ annotationType: 'supports', titleProperty: 'title' }],
): RamenAdapter {
  const source: DatabaseSource = {
    type: 'ramen',
    id: 'source',
    title: 'RAMEN',
    edgeTitleRules,
  };
  return new RamenAdapter(source, queries, { random: (): number => 0 });
}

function annotationGraph(): CypherRow {
  const start: Node = new Node(int(1), ['Work'], {}, 'a');
  const annotation: Node = new Node(
    int(2),
    ['Annotation'],
    { type: 'supports', title: 'Evidence' },
    'note',
  );
  const end: Node = new Node(int(3), ['Person'], {}, 'b');
  const incoming: Relationship = new Relationship(
    int(4),
    int(1),
    int(2),
    'HAS_ANNOTATION',
    {},
    'incoming',
    'a',
    'note',
  );
  const outgoing: Relationship = new Relationship(
    int(5),
    int(2),
    int(3),
    'REFERS_TO',
    {},
    'outgoing',
    'note',
    'b',
  );
  return { start, annotation, end, links: [incoming, outgoing] };
}

function relatedAnnotationsGraph(): CypherRow {
  const start: Node = new Node(int(1), ['Work'], {}, 'a');
  const first: Node = new Node(
    int(2),
    ['Annotation'],
    { type: 'supports', title: 'First' },
    'first',
  );
  const end: Node = new Node(int(3), ['Person'], {}, 'b');
  const second: Node = new Node(
    int(4),
    ['Annotation'],
    { type: 'supports', title: 'Second' },
    'second',
  );
  const secondEnd: Node = new Node(int(5), ['Place'], {}, 'c');
  const other: Node = new Node(
    int(6),
    ['Annotation'],
    { type: 'not-configured' },
    'other',
  );
  const relationships: Relationship[] = [
    new Relationship(
      int(7),
      int(1),
      int(2),
      'HAS_ANNOTATION',
      {},
      'a-first',
      'a',
      'first',
    ),
    new Relationship(
      int(8),
      int(2),
      int(3),
      'REFERS_TO',
      {},
      'first-b',
      'first',
      'b',
    ),
    new Relationship(
      int(9),
      int(2),
      int(4),
      'HAS_ANNOTATION',
      {},
      'first-second',
      'first',
      'second',
    ),
    new Relationship(
      int(10),
      int(4),
      int(5),
      'REFERS_TO',
      {},
      'second-c',
      'second',
      'c',
    ),
    new Relationship(
      int(11),
      int(6),
      int(2),
      'RELATED',
      {},
      'other-first',
      'other',
      'first',
    ),
    new Relationship(
      int(12),
      int(2),
      int(6),
      'RELATED',
      {},
      'first-other',
      'first',
      'other',
    ),
  ];
  return { start, first, end, second, secondEnd, other, relationships };
}

describe('RamenAdapter', (): void => {
  describe('constructor', (): void => {
    it('accepts a RAMEN source, query delegate, and random delegate', (): void => {
      assert.ok(adapter() instanceof RamenAdapter);
    });
  });

  describe('execute', (): void => {
    it('collapses a matching annotation into a titled virtual edge for graph queries', async (): Promise<void> => {
      const source: RamenAdapter = adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows(annotationGraph())),
        }),
      );

      const result: QueryResult = await source.execute({
        type: 'query',
        query: {
          sourceId: 'source',
          query: 'MATCH (n) RETURN n',
          isTableQuery: false,
        },
        arguments: {},
      });

      assert.deepEqual(
        result.nodes.map((node: NodeData): string => node.nativeId),
        ['a', 'b'],
      );
      assert.equal(result.edges.length, 1);
      assert.equal(result.edges[0].nativeId, 'annotation_note');
      assert.equal(result.edges[0].type, 'Evidence');
      assert.equal(result.edges[0].startNativeNodeId, 'a');
      assert.equal(result.edges[0].endNativeNodeId, 'b');
      assert.deepEqual(result.edges[0].properties, {
        type: 'supports',
        title: 'Evidence',
      });
    });

    it('leaves table queries unchanged and bypasses collapse when no title rules exist', async (): Promise<void> => {
      const tableSource: RamenAdapter = adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows<CypherRow>({ value: 42 })),
        }),
      );
      const table: QueryResult = await tableSource.execute({
        type: 'query',
        query: { sourceId: 'source', query: 'RETURN 42', isTableQuery: true },
        arguments: {},
      });
      assert.deepEqual(table.table, [{ value: 42 }]);

      const graph: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows(annotationGraph())),
        }),
        [],
      ).execute({
        type: 'query',
        query: {
          sourceId: 'source',
          query: 'MATCH (n) RETURN n',
          isTableQuery: false,
        },
        arguments: {},
      });
      assert.equal(graph.nodes.length, 3);
      assert.equal(graph.edges.length, 2);
    });

    it('preserves relationships connected to unmatched annotation nodes', async (): Promise<void> => {
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows(relatedAnnotationsGraph())),
        }),
      ).execute({
        type: 'query',
        query: {
          sourceId: 'source',
          query: 'MATCH (n) RETURN n',
          isTableQuery: false,
        },
        arguments: {},
      });

      const related: EdgeData[] = result.edges.filter(
        (edge: EdgeData): boolean => edge.type === 'RELATED',
      );
      assert.deepEqual(
        related.map((edge: EdgeData): [string, string] => [
          edge.startNativeNodeId,
          edge.endNativeNodeId,
        ]),
        [
          ['other', 'first'],
          ['first', 'other'],
        ],
      );
      assert.ok(
        result.edges.some(
          (edge: EdgeData): boolean => edge.nativeId === 'annotation_first',
        ),
      );
    });

    it('uses the annotation type when a title property is not configured', async (): Promise<void> => {
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows(annotationGraph())),
        }),
        [{ annotationType: 'supports', titleProperty: null }],
      ).execute({
        type: 'query',
        query: {
          sourceId: 'source',
          query: 'MATCH (n) RETURN n',
          isTableQuery: false,
        },
        arguments: {},
      });

      assert.equal(result.edges[0].nativeId, 'annotation_note');
      assert.equal(result.edges[0].type, 'supports');
    });

    it('leaves an annotation with incomplete links uncollapsed', async (): Promise<void> => {
      const start: Node = new Node(int(1), ['Work'], {}, 'a');
      const annotation: Node = new Node(
        int(2),
        ['Annotation'],
        { type: 'supports', title: 'Evidence' },
        'note',
      );
      const incoming: Relationship = new Relationship(
        int(3),
        int(1),
        int(2),
        'HAS_ANNOTATION',
        {},
        'incoming',
        'a',
        'note',
      );
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(rows<CypherRow>({ start, annotation, incoming })),
        }),
      ).execute({
        type: 'query',
        query: {
          sourceId: 'source',
          query: 'MATCH (n) RETURN n',
          isTableQuery: false,
        },
        arguments: {},
      });

      assert.deepEqual(
        result.nodes.map((node: NodeData): string => node.nativeId),
        ['a', 'note'],
      );
      assert.deepEqual(
        result.edges.map((edge: EdgeData): string => edge.nativeId),
        ['incoming'],
      );
    });

    it('leaves annotations uncollapsed when an edge endpoint is absent', async (): Promise<void> => {
      const annotation: Node = new Node(
        int(2),
        ['Annotation'],
        { type: 'supports', title: 'Evidence' },
        'note',
      );
      const incoming: Relationship = new Relationship(
        int(3),
        int(1),
        int(2),
        'HAS_ANNOTATION',
        {},
        'incoming',
        'missing-start',
        'note',
      );
      const outgoing: Relationship = new Relationship(
        int(4),
        int(2),
        int(5),
        'REFERS_TO',
        {},
        'outgoing',
        'note',
        'missing-end',
      );
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (): Promise<AsyncIterable<CypherRow>> =>
            Promise.resolve(
              rows<CypherRow>({ annotation, incoming, outgoing }),
            ),
        }),
      ).execute({
        type: 'query',
        query: {
          sourceId: 'source',
          query: 'MATCH (n) RETURN n',
          isTableQuery: false,
        },
        arguments: {},
      });

      assert.deepEqual(
        result.nodes.map((node: NodeData): string => node.nativeId),
        ['note'],
      );
      assert.deepEqual(
        result.edges.map((edge: EdgeData): string => edge.nativeId),
        ['incoming', 'outgoing'],
      );
    });

    it('loads ordinary relationship IDs through the Neo4j relationship query', async (): Promise<void> => {
      let parameters: Readonly<Record<string, unknown>> | undefined;
      const relationship: Relationship = new Relationship(
        int(8),
        int(1),
        int(3),
        'KNOWS',
        {},
        'regular',
        'a',
        'b',
      );
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (
            sourceId: string,
            text: string,
            queryParameters: Readonly<Record<string, unknown>>,
          ): Promise<AsyncIterable<CypherRow>> => {
            parameters = queryParameters;
            return Promise.resolve(rows<CypherRow>({ relationship }));
          },
        }),
      ).execute({ type: 'relationships', nativeIds: ['regular'] });

      assert.deepEqual(parameters, { relationshipIds: ['regular'] });
      assert.deepEqual(
        result.edges.map((edge: EdgeData): string => edge.nativeId),
        ['regular'],
      );
    });

    it('combines regular and annotation relationships and filters by requested IDs', async (): Promise<void> => {
      const calls: string[] = [];
      const regular: Relationship = new Relationship(
        int(8),
        int(1),
        int(3),
        'KNOWS',
        {},
        'regular',
        'a',
        'b',
      );
      const result: QueryResult = await adapter(
        delegate({
          executeCypher: (
            sourceId: string,
            query: string,
          ): Promise<AsyncIterable<CypherRow>> => {
            calls.push(query);
            return query.includes('HAS_ANNOTATION')
              ? Promise.resolve(rows(annotationGraph()))
              : Promise.resolve(rows<CypherRow>({ relationship: regular }));
          },
        }),
      ).execute({
        type: 'relationships',
        nativeIds: ['regular', 'annotation_note', 'not-requested'],
      });

      assert.equal(calls.length, 2);
      assert.match(calls[0], /annotationIds/u);
      assert.deepEqual(
        result.edges.map((edge: EdgeData): string => edge.nativeId),
        ['regular', 'annotation_note'],
      );
      assert.equal(result.limitReached, false);
    });
  });
});
