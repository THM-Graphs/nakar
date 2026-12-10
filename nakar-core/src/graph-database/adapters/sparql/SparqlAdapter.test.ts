import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Literal, NamedNode, Quad, Term } from '@rdfjs/types';
import { DataFactory } from 'rdf-data-factory';
import type { SMap } from 'nakar-core/map';
import { SSet } from 'nakar-core/set';
import {
  type ExpandNodePreviewResult,
  type ExpandNodePreviewResultEntry,
  type Edge,
  type LabelStats,
  LimitConfig,
  LimitConfigCollectionType,
  LimitConfigType,
  type Node,
  QueryArgument,
  QueryArgumentDataType,
  type QueryResult,
  SparqlAdapter,
  type Stats,
} from 'nakar-core/graph-database';
import { SparqlTestDelegate } from '../../testing/SparqlTestDelegate.test';

describe('SparqlAdapter', (): void => {
  describe('executeQuery', (): void => {
    it('collects distinct nodes and edges with RDF metadata', async (): Promise<void> => {
      // given
      const factory: DataFactory = new DataFactory();
      const subject: NamedNode = factory.namedNode('https://example.test/a');
      const predicate: NamedNode = factory.namedNode('https://example.test/p');
      const object: Literal = factory.literal('Hello', 'en');
      const quad: Quad = factory.quad(subject, predicate, object);
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [quad, quad],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        SparqlTestDelegate.credentials,
        'CONSTRUCT WHERE { ?s ?p ?o }',
        [],
        new LimitConfig(
          LimitConfigType.preview,
          LimitConfigCollectionType.graphElements,
        ),
      );

      // then
      assert.equal(result.nodes.size, 2);
      assert.equal(result.relationships.size, 1);
      assert.deepEqual(
        result.nodes.get('"Hello"@en')?.properties['language'],
        'en',
      );
      const edge: Edge = result.relationships.toValueArray()[0];
      assert.equal(edge.startNodeId, '<https://example.test/a>');
      assert.equal(edge.endNodeId, '"Hello"@en');
      assert.equal(edge.type, predicate.value);
      assert.equal(
        delegate.quadQueries[0]?.endpoint.href,
        SparqlTestDelegate.credentials.connectionUrl,
      );
      assert.equal(delegate.bindingQueries.length, 0);
    });

    it('stops at the preview graph limit', async (): Promise<void> => {
      // given
      const factory: DataFactory = new DataFactory();
      const quads: Quad[] = Array.from(
        { length: 200 },
        (unused: unknown, index: number): Quad =>
          factory.quad(
            factory.namedNode('https://example.test/source'),
            factory.namedNode('https://example.test/predicate'),
            factory.literal(index.toString()),
          ),
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => quads,
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        SparqlTestDelegate.credentials,
        'CONSTRUCT WHERE { ?s ?p ?o }',
        [],
        new LimitConfig(
          LimitConfigType.preview,
          LimitConfigCollectionType.graphElements,
        ),
      );

      // then
      assert.equal(result.limitReached, true);
      assert.equal(result.relationships.size, 150);
      assert.equal(result.nodes.has('"150"'), false);
    });

    it('normalizes sparse table rows and serializes query arguments', async (): Promise<void> => {
      // given
      const factory: DataFactory = new DataFactory();
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [
          { first: factory.literal('one') },
          { second: factory.literal('two') },
        ],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);
      const args: QueryArgument[] = [
        new QueryArgument({
          identifier: 'iri',
          value: '<https://example.test/item>',
          dataType: QueryArgumentDataType.sparqlUri,
        }),
        new QueryArgument({
          identifier: 'segment',
          value: 'a/b',
          dataType: QueryArgumentDataType.urlPathSegment,
        }),
        new QueryArgument({
          identifier: 'count',
          value: '2',
          dataType: QueryArgumentDataType.number,
        }),
        new QueryArgument({
          identifier: 'flags',
          value: '[true]',
          dataType: QueryArgumentDataType.json,
        }),
        new QueryArgument({
          identifier: 'name',
          value: 'hello "world"',
          dataType: QueryArgumentDataType.string,
        }),
      ];

      // when
      const result: QueryResult = await adapter.executeQuery(
        SparqlTestDelegate.credentials,
        'SELECT $iri $segment $count $flags $name',
        args,
        new LimitConfig(
          LimitConfigType.preview,
          LimitConfigCollectionType.tableData,
        ),
      );

      // then
      assert.equal(
        delegate.bindingQueries[0]?.query,
        'SELECT <https://example.test/item> a%2Fb 2 [true] ' +
          JSON.stringify('hello "world"'),
      );
      assert.deepEqual(
        result.tableData.map((row: SMap<string, unknown>): object =>
          row.toRecord(),
        ),
        [
          { first: 'one', second: null },
          { first: null, second: 'two' },
        ],
      );
      assert.equal(delegate.quadQueries.length, 0);
    });

    it('rejects malformed IRIs before calling the delegate', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);
      const arg: QueryArgument = new QueryArgument({
        identifier: 'iri',
        value: 'not an IRI',
        dataType: QueryArgumentDataType.sparqlUri,
      });

      // then
      await assert.rejects(
        adapter.executeQuery(
          SparqlTestDelegate.credentials,
          'SELECT $iri',
          [arg],
          new LimitConfig(
            LimitConfigType.preview,
            LimitConfigCollectionType.tableData,
          ),
        ),
        /must be a valid IRI/,
      );
      assert.equal(delegate.bindingQueries.length, 0);
    });

    it('rejects a missing connection URL before executing a query', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // then
      await assert.rejects(
        adapter.executeQuery(
          { ...SparqlTestDelegate.credentials, connectionUrl: null },
          'SELECT * WHERE {}',
          [],
          new LimitConfig(
            LimitConfigType.preview,
            LimitConfigCollectionType.tableData,
          ),
        ),
        /Connection URL is empty/,
      );
      assert.equal(delegate.bindingQueries.length, 0);
    });
  });

  describe('getStats', (): void => {
    it('reports relationship types and parses the triple count', async (): Promise<void> => {
      // given
      const factory: DataFactory = new DataFactory();
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (query: string): Record<string, Term>[] =>
          query.includes('COUNT')
            ? [{ count: factory.literal('42') }]
            : [{ p: factory.namedNode('https://example.test/p') }, {}],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: Stats = await adapter.getStats(
        SparqlTestDelegate.credentials,
      );

      // then
      assert.equal(result.relCount, 42);
      assert.equal(result.relTypeCount, 1);
      assert.equal(result.nodeCount, null);
      assert.deepEqual(
        result.labels?.map((entry: LabelStats): string => entry.label),
        ['NamedNode', 'BlankNode', 'Literal'],
      );
      assert.equal(result.rels?.[0]?.relType, 'https://example.test/p');
    });

    it('returns zero when no count row is available', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: Stats = await adapter.getStats(
        SparqlTestDelegate.credentials,
      );

      // then
      assert.equal(result.relCount, 0);
      assert.deepEqual(result.rels, []);
    });
  });

  describe('expandNodePreview', (): void => {
    it('skips queries when no nodes are selected', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const actual: ExpandNodePreviewResult = await adapter.expandNodePreview(
        SparqlTestDelegate.credentials,
        new SSet<string>(),
      );

      // then
      assert.deepEqual(actual.labels, []);
      assert.deepEqual(actual.relationships, []);
      assert.equal(delegate.bindingQueries.length, 0);
    });

    it('returns positive label counts and valid relationship counts', async (): Promise<void> => {
      // given
      const factory: DataFactory = new DataFactory();
      const predicate: NamedNode = factory.namedNode('https://example.test/p');
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (query: string): Record<string, Term>[] =>
          query.includes('AS ?NamedNode')
            ? [
                Object.fromEntries<Term>([
                  ['NamedNode', factory.literal('2')],
                  ['BlankNode', factory.literal('0')],
                  ['Literal', factory.literal('1')],
                ]),
              ]
            : [
                { p: predicate, count: factory.literal('4') },
                {},
                { p: predicate },
                { p: predicate, count: factory.literal('invalid') },
              ],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const actual: ExpandNodePreviewResult = await adapter.expandNodePreview(
        SparqlTestDelegate.credentials,
        new SSet<string>(['<https://example.test/a>']),
      );

      // then
      assert.deepEqual(
        actual.labels.map(
          (entry: ExpandNodePreviewResultEntry): number => entry.count,
        ),
        [2, 1],
      );
      assert.equal(actual.relationships.length, 1);
      assert.equal(
        actual.relationships[0]?.identificator,
        '<https://example.test/p>',
      );
      assert.equal(actual.relationships[0]?.count, 4);
    });
  });

  describe('search', (): void => {
    it('returns no results for input that is not a URL', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: Node[] = await adapter.search(
        SparqlTestDelegate.credentials,
        'ordinary text',
      );

      // then
      assert.deepEqual(result, []);
      assert.equal(delegate.quadQueries.length, 0);
    });

    it('returns only the node corresponding to the requested URL', async (): Promise<void> => {
      // given
      const factory: DataFactory = new DataFactory();
      const subject: NamedNode = factory.namedNode('https://example.test/a');
      const predicate: NamedNode = factory.namedNode('https://example.test/p');
      const object: Literal = factory.literal('Hello', 'en');
      const quad: Quad = factory.quad(subject, predicate, object);
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [quad],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: Node[] = await adapter.search(
        SparqlTestDelegate.credentials,
        subject.value,
      );

      // then
      assert.deepEqual(
        result.map((node: Node): string => node.nativeId),
        ['<https://example.test/a>'],
      );
    });
  });

  describe('findNodeByNativeId', (): void => {
    it('returns just the requested node', async (): Promise<void> => {
      // given
      const factory: DataFactory = new DataFactory();
      const subject: NamedNode = factory.namedNode('https://example.test/a');
      const predicate: NamedNode = factory.namedNode('https://example.test/p');
      const object: Literal = factory.literal('Hello', 'en');
      const quad: Quad = factory.quad(subject, predicate, object);
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [quad],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: QueryResult = await adapter.findNodeByNativeId(
        SparqlTestDelegate.credentials,
        '<https://example.test/a>',
      );

      // then
      assert.deepEqual(result.nodes.toKeyArray(), ['<https://example.test/a>']);
      assert.equal(result.relationships.size, 0);
    });

    it('returns an empty result if no matching node is found', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: QueryResult = await adapter.findNodeByNativeId(
        SparqlTestDelegate.credentials,
        '<https://example.test/missing>',
      );

      // then
      assert.equal(result.size, 0);
    });
  });

  describe('expandNode', (): void => {
    it('combines relationship and label filters in both directions', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      await adapter.expandNode(
        SparqlTestDelegate.credentials,
        new SSet<string>([
          '<https://example.test/a>',
          '<https://example.test/b>',
        ]),
        {
          relationships: new SSet<string>(['<https://example.test/p>']),
          labels: new SSet<string>(['NamedNode', 'BlankNode', 'Literal']),
        },
      );

      // then
      const query: string = delegate.quadQueries[0]?.query ?? '';
      assert.match(
        query,
        /FILTER\(\?allowedPredicate1 IN .* \|\| isIRI\(\?o1\) \|\| isBlank\(\?o1\) \|\| isLiteral\(\?o1\)\)/,
      );
      assert.match(query, /\?allowedPredicate2 IN/);
    });

    it('uses a preview limit when no filter is supplied', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      await adapter.expandNode(
        SparqlTestDelegate.credentials,
        new SSet<string>([
          '<https://example.test/a>',
          '<https://example.test/b>',
        ]),
        null,
      );

      // then
      assert.match(delegate.quadQueries[0]?.query ?? '', /LIMIT 300/);
    });

    it('filters out every direction when both filter sets are empty', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      await adapter.expandNode(
        SparqlTestDelegate.credentials,
        new SSet<string>([
          '<https://example.test/a>',
          '<https://example.test/b>',
        ]),
        { relationships: new SSet<string>(), labels: new SSet<string>() },
      );

      // then
      assert.equal(
        delegate.quadQueries[0]?.query.match(/FILTER\(false\)/g)?.length,
        2,
      );
    });
  });

  describe('findRelationshipsByIds', (): void => {
    it('skips the delegate for an empty selection', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      const result: QueryResult = await adapter.findRelationshipsByIds(
        SparqlTestDelegate.credentials,
        [],
      );

      // then
      assert.equal(result.size, 0);
      assert.equal(delegate.quadQueries.length, 0);
    });

    it('decodes a relationship ID into its RDF terms', async (): Promise<void> => {
      // given
      const factory: DataFactory = new DataFactory();
      const subject: NamedNode = factory.namedNode('https://example.test/a');
      const predicate: NamedNode = factory.namedNode('https://example.test/p');
      const object: Literal = factory.literal('Hello', 'en');
      const quad: Quad = factory.quad(subject, predicate, object);
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [quad],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);
      const id: string = [
        '<https://example.test/a>',
        '<https://example.test/p>',
        '"Hello"@en',
      ]
        .map((term: string): string => Buffer.from(term).toString('base64'))
        .join(':');

      // when
      const result: QueryResult = await adapter.findRelationshipsByIds(
        SparqlTestDelegate.credentials,
        [id],
      );

      // then
      assert.match(
        delegate.quadQueries[0]?.query ?? '',
        /\(<https:\/\/example.test\/a> <https:\/\/example.test\/p> "Hello"@en\)/,
      );
      assert.equal(result.relationships.size, 1);
    });
  });

  describe('testConnection', (): void => {
    it('probes the endpoint with a one-row SELECT', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      await adapter.testConnection(SparqlTestDelegate.credentials);

      // then
      assert.match(
        delegate.bindingQueries[0]?.query ?? '',
        /SELECT \?s[\s\S]*LIMIT 1/,
      );
      assert.equal(delegate.quadQueries.length, 0);
    });
  });

  describe('loadConnectingRelationships', (): void => {
    it('restricts the generated query to the selected nodes', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      await adapter.loadConnectingRelationships(
        SparqlTestDelegate.credentials,
        new SSet<string>([
          '<https://example.test/a>',
          '<https://example.test/b>',
        ]),
      );

      // then
      assert.match(
        delegate.quadQueries[0]?.query ?? '',
        /VALUES \?o \{ <https:\/\/example.test\/a> <https:\/\/example.test\/b> \}/,
      );
    });
  });

  describe('expandClusterNode', (): void => {
    it('restricts the generated query to the selected nodes', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      await adapter.expandClusterNode(
        SparqlTestDelegate.credentials,
        new SSet<string>([
          '<https://example.test/a>',
          '<https://example.test/b>',
        ]),
        new SSet<string>(['<https://example.test/neighbor>']),
      );

      // then
      assert.match(
        delegate.quadQueries[0]?.query ?? '',
        /VALUES \?neighbor \{ <https:\/\/example.test\/neighbor> \}/,
      );
    });
  });

  describe('findShortestPath', (): void => {
    it('restricts the generated query to the selected nodes', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: SparqlAdapter = new SparqlAdapter(delegate);

      // when
      await adapter.findShortestPath(
        SparqlTestDelegate.credentials,
        new SSet<string>([
          '<https://example.test/a>',
          '<https://example.test/b>',
        ]),
      );

      // then
      assert.match(
        delegate.quadQueries[0]?.query ?? '',
        /FILTER\(\?source != \?target\)/,
      );
    });
  });
});
