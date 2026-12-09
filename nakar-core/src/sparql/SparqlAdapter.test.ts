import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NamedNode, Quad } from '@rdfjs/types';
import { DataFactory } from 'rdf-data-factory';
import { InvalidDataError } from '../error/InvalidDataError';
import type { NodeData } from '../graph/NodeData';
import type { GraphRequest } from '../database/GraphRequest';
import type {
  GraphSourceDelegate,
  SparqlBinding,
} from '../database/GraphSourceDelegate';
import type { QueryResult } from '../database/QueryResult';
import { SparqlAdapter } from './SparqlAdapter';

const factory: DataFactory = new DataFactory();

async function* values<T>(...items: T[]): AsyncIterable<T> {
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
  args: Record<string, unknown> = {},
  argumentTypes?: Record<
    string,
    | 'string'
    | 'number'
    | 'json'
    | 'sparqlUri'
    | 'urlPathSegment'
    | 'startDateTime'
    | 'endDateTime'
  >,
): Extract<GraphRequest, { type: 'query' }> {
  return {
    type: 'query',
    query: { sourceId: 'source', query, isTableQuery },
    arguments: args,
    argumentTypes,
  };
}

function adapter(queries: GraphSourceDelegate = delegate()): SparqlAdapter {
  return new SparqlAdapter(
    { type: 'sparql', id: 'source', title: 'SPARQL source' },
    queries,
    { random: (): number => 0 },
  );
}

describe('SparqlAdapter', (): void => {
  describe('constructor', (): void => {
    it('accepts a source, query delegate, and random delegate', (): void => {
      assert.ok(adapter() instanceof SparqlAdapter);
    });
  });

  describe('execute', (): void => {
    it('substitutes typed arguments and normalizes sparse table rows', async (): Promise<void> => {
      const queries: string[] = [];
      const result: QueryResult = await adapter(
        delegate({
          executeSparqlBindings: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<SparqlBinding>> => {
            assert.equal(sourceId, 'source');
            queries.push(text);
            return Promise.resolve(
              values<SparqlBinding>(
                { name: factory.literal('Ada') },
                { age: factory.literal('42'), name: undefined },
              ),
            );
          },
        }),
      ).execute(
        queryRequest(
          'SELECT $path $iri $json $missing',
          true,
          {
            path: 'Ada Lovelace/ß',
            iri: '<https://example.test/person>',
            json: { active: true },
          },
          { path: 'urlPathSegment', iri: 'sparqlUri', json: 'json' },
        ),
      );

      assert.deepEqual(queries, [
        'SELECT Ada%20Lovelace%2F%C3%9F <https://example.test/person> {"active":true} $missing',
      ]);
      assert.deepEqual(result.table, [
        { name: 'Ada', age: null },
        { name: null, age: '42' },
      ]);
      assert.deepEqual(result.nodes, []);
      assert.deepEqual(result.edges, []);
      assert.equal(result.limitReached, false);
    });

    it('converts graph quads to unique nodes and edges with RDF literal properties', async (): Promise<void> => {
      const subject: NamedNode = factory.namedNode(
        'https://example.test/subject',
      );
      const predicate: NamedNode = factory.namedNode(
        'https://example.test/name',
      );
      const object: Quad['object'] = factory.literal('Ada', 'en');
      const item: Quad = factory.quad(subject, predicate, object);
      let query: string | undefined;
      const result: QueryResult = await adapter(
        delegate({
          executeSparqlGraph: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<Quad>> => {
            assert.equal(sourceId, 'source');
            query = text;
            return Promise.resolve(values(item, item));
          },
        }),
      ).execute(queryRequest('CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }'));

      assert.equal(query, 'CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }');
      assert.equal(result.nodes.length, 2);
      assert.equal(result.edges.length, 1);
      assert.deepEqual(result.nodes[0].namesInQuery, ['Subject']);
      assert.deepEqual(result.nodes[1].namesInQuery, ['Object']);
      assert.equal(result.nodes[1].properties['language'], 'en');
      assert.equal(result.nodes[1].properties['value'], 'Ada');
      assert.equal(result.edges[0].type, predicate.value);
      assert.equal(result.limitReached, false);
    });

    it('rejects a missing query and arguments without a JSON representation', async (): Promise<void> => {
      const source: SparqlAdapter = adapter();
      await assert.rejects(
        source.execute(queryRequest(null)),
        InvalidDataError,
      );
      await assert.rejects(
        source.execute(
          queryRequest('SELECT $value', false, {
            value: (): void => undefined,
          }),
        ),
        InvalidDataError,
      );
    });

    it('rejects non-string URL path and SPARQL IRI arguments', async (): Promise<void> => {
      const source: SparqlAdapter = adapter();
      await assert.rejects(
        source.execute(
          queryRequest(
            'SELECT $value',
            false,
            { value: 42 },
            {
              value: 'urlPathSegment',
            },
          ),
        ),
        InvalidDataError,
      );
      await assert.rejects(
        source.execute(
          queryRequest(
            'SELECT $value',
            false,
            { value: 42 },
            {
              value: 'sparqlUri',
            },
          ),
        ),
        InvalidDataError,
      );
    });

    it('rejects invalid IRI arguments and unsupported RDF terms', async (): Promise<void> => {
      const source: SparqlAdapter = adapter();
      await assert.rejects(
        source.execute(
          queryRequest(
            'SELECT $value',
            false,
            {
              value: 'https://example.test/<invalid>',
            },
            {
              value: 'sparqlUri',
            },
          ),
        ),
        InvalidDataError,
      );
      await assert.rejects(
        source.execute({ type: 'node', nativeIds: ['bare-word'] }),
        InvalidDataError,
      );
    });

    it('ignores a single blank node lookup without querying the source', async (): Promise<void> => {
      const result: QueryResult = await adapter().execute({
        type: 'node',
        nativeIds: ['_:blank'],
      });

      assert.deepEqual(result, {
        nodes: [],
        edges: [],
        table: [],
        limitReached: false,
      });
    });

    it('filters node results to the requested native ID and drops edges', async (): Promise<void> => {
      const requested: NamedNode = factory.namedNode(
        'https://example.test/requested',
      );
      const other: NamedNode = factory.namedNode('https://example.test/other');
      const predicate: NamedNode = factory.namedNode(
        'https://example.test/knows',
      );
      const result: QueryResult = await adapter(
        delegate({
          executeSparqlGraph: (): Promise<AsyncIterable<Quad>> =>
            Promise.resolve(values(factory.quad(requested, predicate, other))),
        }),
      ).execute({ type: 'node', nativeIds: [`<${requested.value}>`] });

      assert.deepEqual(
        result.nodes.map((node: NodeData): string => node.nativeId),
        [`<${requested.value}>`],
      );
      assert.deepEqual(result.edges, []);
    });

    it('rejects node requests with anything other than one native ID', async (): Promise<void> => {
      const source: SparqlAdapter = adapter();
      await assert.rejects(
        source.execute({ type: 'node', nativeIds: [] }),
        InvalidDataError,
      );
      await assert.rejects(
        source.execute({
          type: 'node',
          nativeIds: ['<https://a.test>', '<https://b.test>'],
        }),
        InvalidDataError,
      );
    });

    it('builds relationship queries and omits blank-node relationships', async (): Promise<void> => {
      const observed: string[] = [];
      const source: SparqlAdapter = adapter(
        delegate({
          executeSparqlGraph: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<Quad>> => {
            assert.equal(sourceId, 'source');
            observed.push(text);
            return Promise.resolve(values<Quad>());
          },
        }),
      );
      const relation: string = JSON.stringify([
        '<https://example.test/start>',
        '<https://example.test/link>',
        '"a value"@en',
      ]);

      await source.execute({ type: 'relationships', nativeIds: [relation] });
      await source.execute({
        type: 'relationships',
        nativeIds: [
          JSON.stringify([
            '_:start',
            '<https://example.test/link>',
            '<https://example.test/end>',
          ]),
        ],
      });
      await source.execute({
        type: 'relationships',
        nativeIds: [
          JSON.stringify([
            '<https://example.test/start>',
            '<https://example.test/link>',
            '_:end',
          ]),
        ],
      });

      assert.match(observed[0], /VALUES \(\?s \?p \?o\) \{ \(/u);
      assert.match(observed[0], /"a value"@en/u);
      assert.match(observed[1], /VALUES \(\?s \?p \?o\) \{ {2}\}/u);
      assert.match(observed[2], /VALUES \(\?s \?p \?o\) \{ {2}\}/u);
    });

    it('rejects invalid relationship JSON and malformed relationship IDs', async (): Promise<void> => {
      const source: SparqlAdapter = adapter();
      for (const id of ['not-json', '{}', '["only", "two"]', '[1, "p", "o"]']) {
        await assert.rejects(
          source.execute({ type: 'relationships', nativeIds: [id] }),
          InvalidDataError,
        );
      }
    });

    it('builds connect and shortest-path queries', async (): Promise<void> => {
      const observed: string[] = [];
      const source: SparqlAdapter = adapter(
        delegate({
          executeSparqlGraph: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<Quad>> => {
            assert.equal(sourceId, 'source');
            observed.push(text);
            return Promise.resolve(values<Quad>());
          },
        }),
      );
      const ids: string[] = [
        '<https://example.test/a>',
        '<https://example.test/b>',
      ];

      await source.execute({ type: 'connect', nativeIds: ids });
      await source.execute({ type: 'shortestPath', nativeIds: ids });

      assert.match(
        observed[0],
        /VALUES \?s \{ <https:\/\/example\.test\/a> <https:\/\/example\.test\/b> \}/u,
      );
      assert.match(observed[1], /FILTER\(\?source != \?target\)/u);
      assert.match(observed[1], /UNION \{ \?middle \?p13 \?source/u);
    });

    it('builds clustered, unrestricted, and constrained expansion queries', async (): Promise<void> => {
      const observed: string[] = [];
      const source: SparqlAdapter = adapter(
        delegate({
          executeSparqlGraph: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<Quad>> => {
            assert.equal(sourceId, 'source');
            observed.push(text);
            return Promise.resolve(values<Quad>());
          },
        }),
      );

      await source.execute({
        type: 'expand',
        nativeIds: ['<https://example.test/node>'],
        neighborIds: ['<https://example.test/neighbor>'],
        cluster: true,
        limit: null,
      });
      await source.execute({
        type: 'expand',
        nativeIds: ['<https://example.test/node>'],
        neighborIds: [],
        cluster: false,
        limit: null,
      });
      await source.execute({
        type: 'expand',
        nativeIds: ['<https://example.test/node>'],
        neighborIds: [],
        cluster: false,
        limit: {
          labels: ['NamedNode', 'BlankNode', 'Literal'],
          relationships: [
            'https://example.test/first',
            '<https://example.test/second>',
          ],
        },
      });
      await source.execute({
        type: 'expand',
        nativeIds: ['<https://example.test/node>'],
        neighborIds: [],
        cluster: false,
        limit: { labels: [], relationships: [] },
      });

      assert.match(
        observed[0],
        /VALUES \?neighbor \{ <https:\/\/example\.test\/neighbor> \}/u,
      );
      assert.match(observed[0], /\?neighbor \?p \?node/u);
      assert.match(observed[1], /LIMIT 300$/u);
      assert.doesNotMatch(observed[1], /FILTER\(/u);
      assert.match(
        observed[2],
        /<https:\/\/example\.test\/first>, <https:\/\/example\.test\/second>/u,
      );
      assert.match(observed[2], /isIRI\(\?o1\)/u);
      assert.match(observed[2], /isBlank\(\?o2\)/u);
      assert.match(observed[2], /isLiteral\(\?o1\)/u);
      assert.match(observed[2], /LIMIT 5000$/u);
      assert.match(observed[3], /FILTER\(false\)/u);
    });

    it('reports when the graph result limit is reached', async (): Promise<void> => {
      const quads: Quad[] = [];
      for (let index: number = 0; index < 100; index += 1) {
        quads.push(
          factory.quad(
            factory.namedNode(`https://example.test/subject/${index}`),
            factory.namedNode('https://example.test/predicate'),
            factory.namedNode(`https://example.test/object/${index}`),
          ),
        );
      }
      const result: QueryResult = await adapter(
        delegate({
          executeSparqlGraph: (): Promise<AsyncIterable<Quad>> =>
            Promise.resolve(values(...quads)),
        }),
      ).execute({
        type: 'expand',
        nativeIds: ['<https://example.test/root>'],
        neighborIds: [],
        cluster: false,
        limit: null,
      });

      assert.equal(result.limitReached, true);
      assert.equal(result.nodes.length + result.edges.length, 300);
    });

    it('reports when the table result limit is reached', async (): Promise<void> => {
      const result: QueryResult = await adapter(
        delegate({
          executeSparqlBindings: (): Promise<AsyncIterable<SparqlBinding>> =>
            Promise.resolve(
              values<SparqlBinding>(
                ...Array.from({ length: 5000 }, (): SparqlBinding => ({
                  value: factory.literal('row'),
                })),
              ),
            ),
        }),
      ).execute(queryRequest('SELECT ?value', true));

      assert.equal(result.table.length, 5000);
      assert.equal(result.limitReached, true);
    });
  });

  describe('getSearchCapabilities', (): void => {
    it('reports exact native ID search support only', async (): Promise<void> => {
      assert.deepEqual(await adapter().getSearchCapabilities(), {
        canExactMatchNativeId: true,
        canExactMatchLabel: false,
        exactMatchNodeProperties: {},
        fuzzyMatchNodeProperties: {},
        special: [],
      });
    });
  });

  describe('search', (): void => {
    it('rejects malformed IRIs without querying the source', async (): Promise<void> => {
      const result: NodeData[] = await adapter().search(
        'https://example.test/<invalid>',
      );
      const bracketed: NodeData[] = await adapter().search('<not an IRI>');

      assert.deepEqual(result, []);
      assert.deepEqual(bracketed, []);
    });

    it('trims and unwraps a valid IRI and returns the matching node', async (): Promise<void> => {
      const requested: NamedNode = factory.namedNode(
        'https://example.test/person',
      );
      const other: NamedNode = factory.namedNode('https://example.test/other');
      const result: NodeData[] = await adapter(
        delegate({
          executeSparqlGraph: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<Quad>> => {
            assert.equal(sourceId, 'source');
            assert.match(
              text,
              /VALUES \?node \{ <https:\/\/example\.test\/person> \}/u,
            );
            return Promise.resolve(
              values(
                factory.quad(
                  requested,
                  factory.namedNode('https://example.test/name'),
                  other,
                ),
              ),
            );
          },
        }),
      ).search(' <https://example.test/person> ');

      assert.equal(result.length, 1);
      assert.equal(result[0].nativeId, `<${requested.value}>`);
    });
  });

  describe('expandNodePreview', (): void => {
    it('returns an empty preview when all requested IDs are blank nodes', async (): Promise<void> => {
      assert.deepEqual(await adapter().expandNodePreview(['_:blank']), {
        labels: [],
        relationships: [],
      });
    });

    it('keeps only valid label and named-predicate counts', async (): Promise<void> => {
      const bindingQueries: string[] = [];
      const result: Awaited<ReturnType<SparqlAdapter['expandNodePreview']>> =
        await adapter(
          delegate({
            executeSparqlBindings: (
              sourceId: string,
              text: string,
            ): Promise<AsyncIterable<SparqlBinding>> => {
              assert.equal(sourceId, 'source');
              bindingQueries.push(text);
              return Promise.resolve(
                text.includes('SELECT ?id')
                  ? values<SparqlBinding>(
                      {
                        id: factory.literal('NamedNode'),
                        count: factory.literal('3'),
                      },
                      { id: undefined, count: factory.literal('1') },
                      {
                        id: factory.literal('Literal'),
                        count: factory.literal('0'),
                      },
                      {
                        id: factory.literal('Fraction'),
                        count: factory.literal('1.5'),
                      },
                      {
                        id: factory.literal('Invalid'),
                        count: factory.literal('bad'),
                      },
                    )
                  : values<SparqlBinding>(
                      {
                        p: factory.namedNode('https://example.test/knows'),
                        count: factory.literal('2'),
                      },
                      {
                        p: factory.namedNode('https://example.test/ignored'),
                        count: factory.literal('0'),
                      },
                      {
                        p: factory.literal('not a predicate'),
                        count: factory.literal('8'),
                      },
                      {
                        p: factory.namedNode('https://example.test/missing'),
                        count: undefined,
                      },
                    ),
              );
            },
          }),
        ).expandNodePreview(['<https://example.test/node>']);

      assert.equal(bindingQueries.length, 2);
      assert.deepEqual(result.labels, [
        { id: 'NamedNode', title: 'NamedNode', count: 3 },
      ]);
      assert.deepEqual(result.relationships, [
        {
          id: '<https://example.test/knows>',
          title: '<https://example.test/knows>',
          count: 2,
        },
      ]);
    });
  });
});
