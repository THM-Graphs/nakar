import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NamedNode, Quad } from '@rdfjs/types';
import { DataFactory } from 'rdf-data-factory';
import type { DatabaseSource } from '../database/DatabaseSource';
import type {
  GraphSourceDelegate,
  SparqlBinding,
} from '../database/GraphSourceDelegate';
import type { GraphRequest } from '../database/GraphRequest';
import type { QueryResult } from '../database/QueryResult';
import type { NodeData } from '../graph/NodeData';
import { WikidataAdapter } from './WikidataAdapter';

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

function adapter(
  queries: GraphSourceDelegate = delegate(),
  source: DatabaseSource = {
    type: 'wikidata',
    id: 'wikidata',
    title: 'Wikidata',
    language: 'de',
  },
): WikidataAdapter {
  return new WikidataAdapter(source, queries, { random: (): number => 0 });
}

describe('WikidataAdapter', (): void => {
  describe('constructor', (): void => {
    it('accepts a Wikidata source, query delegate, and random delegate', (): void => {
      assert.ok(adapter() instanceof WikidataAdapter);
    });
  });

  describe('execute', (): void => {
    it('enriches named nodes and relationships using the best configured-language label', async (): Promise<void> => {
      const subject: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q1',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const object: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const quad: Quad = factory.quad(subject, predicate, object);
      let labelQuery: string = '';
      const result: QueryResult = await adapter(
        delegate({
          executeSparqlGraph: (): Promise<AsyncIterable<Quad>> =>
            Promise.resolve(values(quad)),
          executeSparqlBindings: (
            sourceId: string,
            query: string,
          ): Promise<AsyncIterable<SparqlBinding>> => {
            labelQuery = query;
            return Promise.resolve(
              values<SparqlBinding>(
                {
                  input: predicate,
                  inputLabel: factory.literal('instance of', 'en'),
                  lang: factory.literal('en'),
                },
                {
                  input: subject,
                  inputLabel: factory.literal('Person', 'de'),
                  lang: factory.literal('de'),
                },
                {
                  input: subject,
                  inputLabel: factory.literal('human', 'en'),
                  lang: factory.literal('en'),
                },
                {
                  input: subject,
                  inputLabel: factory.literal('fallback', 'de'),
                },
                {
                  input: object,
                  inputLabel: factory.literal('Answer', 'mul'),
                  lang: factory.literal('mul'),
                },
                {
                  input: object,
                  inputLabel: factory.literal('ignored language', 'fr'),
                },
                {
                  input: factory.literal('not an IRI'),
                  inputLabel: factory.literal('ignored'),
                  lang: factory.literal('de'),
                },
              ),
            );
          },
        }),
      ).execute({
        type: 'query',
        query: {
          sourceId: 'wikidata',
          query: 'CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }',
          isTableQuery: false,
        },
        arguments: {},
      });

      assert.match(
        labelQuery,
        /FILTER\(LANG\(\?label\) IN \("de", "mul", "en"\)\)/u,
      );
      assert.equal(result.nodes[0].properties['qid'], 'Q1');
      assert.equal(result.nodes[0].properties['label'], 'Person');
      assert.equal(result.nodes[1].properties['qid'], 'Q42');
      assert.equal(result.nodes[1].properties['label'], 'Answer');
      assert.equal(result.edges[0].type, 'instance of');
    });

    it('does not request labels for non-Wikidata sources or empty graphs', async (): Promise<void> => {
      let bindingCalls: number = 0;
      const queries: GraphSourceDelegate = delegate({
        executeSparqlGraph: (): Promise<AsyncIterable<Quad>> =>
          Promise.resolve(values<Quad>()),
        executeSparqlBindings: (): Promise<AsyncIterable<SparqlBinding>> => {
          bindingCalls += 1;
          return Promise.resolve(values<SparqlBinding>());
        },
      });
      const request: Extract<GraphRequest, { type: 'query' }> = {
        type: 'query' as const,
        query: {
          sourceId: 'wikidata',
          query: 'CONSTRUCT {} WHERE {}',
          isTableQuery: false,
        },
        arguments: {},
      };

      const result: QueryResult = await adapter(queries).execute(request);
      assert.deepEqual(result.nodes, []);
      assert.deepEqual(result.edges, []);
      assert.equal(bindingCalls, 0);

      const other: QueryResult = await adapter(queries, {
        type: 'sparql',
        id: 'other',
      }).execute({
        ...request,
        query: { ...request.query, sourceId: 'other' },
      });
      assert.equal(other.nodes.length, 0);
      assert.equal(bindingCalls, 0);
    });
  });

  describe('getSearchCapabilities', (): void => {
    it('adds Q-ID search to the SPARQL capabilities', async (): Promise<void> => {
      const capabilities: Awaited<
        ReturnType<WikidataAdapter['getSearchCapabilities']>
      > = await adapter().getSearchCapabilities();

      assert.equal(capabilities.canExactMatchNativeId, true);
      assert.deepEqual(capabilities.special, ['Q-ID']);
    });
  });

  describe('search', (): void => {
    it('normalizes a trimmed Q-ID to an uppercase Wikidata entity IRI', async (): Promise<void> => {
      let query: string = '';
      const result: NodeData[] = await adapter(
        delegate({
          executeSparqlGraph: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<Quad>> => {
            query = text;
            return Promise.resolve(values<Quad>());
          },
        }),
      ).search(' q42 ');

      assert.deepEqual(result, []);
      assert.match(query, /<http:\/\/www\.wikidata\.org\/entity\/Q42>/u);
    });

    it('passes non-Q-ID search terms through as IRIs', async (): Promise<void> => {
      let query: string = '';
      const result: NodeData[] = await adapter(
        delegate({
          executeSparqlGraph: (
            sourceId: string,
            text: string,
          ): Promise<AsyncIterable<Quad>> => {
            query = text;
            return Promise.resolve(values<Quad>());
          },
        }),
      ).search(' https://example.org/resource ');

      assert.deepEqual(result, []);
      assert.match(query, /<https:\/\/example\.org\/resource>/u);
    });
  });

  describe('expandNodePreview', (): void => {
    it('replaces relationship IRIs with the preferred Wikidata label', async (): Promise<void> => {
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      let calls: number = 0;
      let titleQuery: string = '';
      const preview: Awaited<ReturnType<WikidataAdapter['expandNodePreview']>> =
        await adapter(
          delegate({
            executeSparqlBindings: (
              sourceId: string,
              query: string,
            ): Promise<AsyncIterable<SparqlBinding>> => {
              calls += 1;
              if (query.includes('SELECT ?id')) {
                return Promise.resolve(
                  values<SparqlBinding>({
                    id: factory.literal('NamedNode'),
                    count: factory.literal('2'),
                  }),
                );
              }
              if (query.includes('SELECT ?p')) {
                return Promise.resolve(
                  values<SparqlBinding>({
                    p: predicate,
                    count: factory.literal('3'),
                  }),
                );
              }
              titleQuery = query;
              return Promise.resolve(
                values<SparqlBinding>({
                  input: predicate,
                  inputLabel: factory.literal('ist ein', 'de'),
                  lang: factory.literal('de'),
                }),
              );
            },
          }),
        ).expandNodePreview(['<http://www.wikidata.org/entity/Q1>']);

      assert.equal(calls, 3);
      assert.match(titleQuery, /"de", "mul", "en"/u);
      assert.deepEqual(preview.labels, [
        { id: 'NamedNode', title: 'NamedNode', count: 2 },
      ]);
      assert.deepEqual(preview.relationships, [
        {
          id: '<http://www.wikidata.org/prop/direct/P31>',
          title: 'ist ein',
          count: 3,
        },
      ]);
    });

    it('keeps the empty preview empty without a label query', async (): Promise<void> => {
      let calls: number = 0;
      const preview: Awaited<ReturnType<WikidataAdapter['expandNodePreview']>> =
        await adapter(
          delegate({
            executeSparqlBindings: (): Promise<
              AsyncIterable<SparqlBinding>
            > => {
              calls += 1;
              return Promise.resolve(values<SparqlBinding>());
            },
          }),
        ).expandNodePreview([]);

      assert.deepEqual(preview, { labels: [], relationships: [] });
      assert.equal(calls, 0);
    });
  });
});
