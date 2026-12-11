import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Quad, Term } from '@rdfjs/types';
import type { NamedNode } from '@rdfjs/types';
import { DataFactory } from 'rdf-data-factory';
import { SSet } from 'nakar-core/set';
import {
  type Credentials,
  DatabaseType,
  type ExpandNodePreviewResult,
  LimitConfig,
  LimitConfigCollectionType,
  LimitConfigType,
  type Node,
  type QueryResult,
  type SearchCapabilities,
  WikidataAdapter,
} from 'nakar-core/graph-database';
import { SparqlTestDelegate } from '../../testing/SparqlTestDelegate.test';
describe('WikidataAdapter', (): void => {
  describe('executeQuery', (): void => {
    it('enriches graph results with QIDs and localized titles', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const target: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q5',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [factory.quad(item, predicate, target)],
        (): Record<string, Term>[] => [
          { input: item, inputLabel: factory.literal('Douglas Adams', 'de') },
          { input: predicate, inputLabel: factory.literal('ist ein', 'de') },
          { input: target },
        ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        credentials,
        'CONSTRUCT WHERE { ?s ?p ?o }',
        [],
        new LimitConfig(
          LimitConfigType.default,
          LimitConfigCollectionType.graphElements,
        ),
        {
          wikidataLanguage: ' de ',
          databaseType: DatabaseType.wikidata,
          nodeConfigurations: [],
        },
      );

      // then
      assert.equal(
        result.nodes.get('<' + item.value + '>')?.properties['qid'],
        'Q42',
      );
      assert.equal(
        result.nodes.get('<' + item.value + '>')?.properties['label'],
        'Douglas Adams',
      );
      assert.equal(
        result.nodes.get('<' + target.value + '>')?.properties['qid'],
        'Q5',
      );
      assert.equal(result.relationships.toValueArray()[0]?.type, 'ist ein');
      assert.match(
        delegate.bindingQueries[0]?.query ?? '',
        /LANG\(\?label\) = "de"/,
      );
    });

    it('preserves table results and skips title lookup', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [{ name: factory.literal('Ada') }],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        credentials,
        'SELECT ?name WHERE {}',
        [],
        new LimitConfig(
          LimitConfigType.default,
          LimitConfigCollectionType.tableData,
        ),
        {
          wikidataLanguage: ' de ',
          databaseType: DatabaseType.wikidata,
          nodeConfigurations: [],
        },
      );

      // then
      assert.deepEqual(result.tableData[0]?.toRecord(), { name: 'Ada' });
      assert.equal(delegate.bindingQueries.length, 1);
    });
  });

  describe('getSearchCapabilities', (): void => {
    it('advertises QID support without requesting data', async (): Promise<void> => {
      // given
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const actual: SearchCapabilities = await adapter.getSearchCapabilities();

      // then
      assert.equal(actual.special.has('Q-ID'), true);
      assert.equal(actual.canExactMatchNativeId, true);
      assert.equal(delegate.bindingQueries.length, 0);
    });
  });

  describe('expandNodePreview', (): void => {
    it('resolves the display title while retaining the predicate identifier', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const target: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q5',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [factory.quad(item, predicate, target)],
        (query: string): Record<string, Term>[] =>
          query.includes('AS ?count')
            ? [{ p: predicate, count: factory.literal('4') }]
            : [
                { input: item, inputLabel: factory.literal('Douglas Adams') },
                {
                  input: predicate,
                  inputLabel: factory.literal('instance of'),
                },
              ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const actual: ExpandNodePreviewResult = await adapter.expandNodePreview(
        credentials,
        new SSet<string>(['<http://www.wikidata.org/entity/Q42>']),
      );

      // then
      assert.equal(
        actual.relationships[0]?.identificator,
        '<http://www.wikidata.org/prop/direct/P31>',
      );
      assert.equal(actual.relationships[0]?.title, 'instance of');
      assert.equal(actual.relationships[0]?.count, 4);
    });
  });

  describe('findRelationshipsByIds', (): void => {
    it('keeps the relationship identifier while enriching its display type', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const target: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q5',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [factory.quad(item, predicate, target)],
        (query: string): Record<string, Term>[] =>
          query.includes('AS ?count')
            ? [{ p: predicate, count: factory.literal('4') }]
            : [
                { input: item, inputLabel: factory.literal('Douglas Adams') },
                {
                  input: predicate,
                  inputLabel: factory.literal('instance of'),
                },
              ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);
      const id: string = [item, predicate, target]
        .map((term: NamedNode): string =>
          Buffer.from('<' + term.value + '>').toString('base64'),
        )
        .join(':');

      // when
      const actual: QueryResult = await adapter.findRelationshipsByIds(
        credentials,
        [id],
      );

      // then
      assert.equal(actual.relationships.get(id)?.type, 'instance of');
      assert.equal(
        actual.nodes.get('<' + item.value + '>')?.properties['label'],
        'Douglas Adams',
      );
    });
  });

  describe('loadConnectingRelationships', (): void => {
    it('enriches the returned nodes with Wikidata titles and QIDs', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const target: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q5',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [factory.quad(item, predicate, target)],
        (query: string): Record<string, Term>[] =>
          query.includes('AS ?count')
            ? [{ p: predicate, count: factory.literal('4') }]
            : [
                { input: item, inputLabel: factory.literal('Douglas Adams') },
                {
                  input: predicate,
                  inputLabel: factory.literal('instance of'),
                },
              ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const actual: QueryResult = await adapter.loadConnectingRelationships(
        credentials,
        new SSet<string>(['<http://www.wikidata.org/entity/Q42>']),
      );

      // then
      const node: Node | undefined = actual.nodes.get(
        '<http://www.wikidata.org/entity/Q42>',
      );
      assert.ok(node);
      assert.equal(node.properties['qid'], 'Q42');
      assert.equal(node.properties['label'], 'Douglas Adams');
    });
  });

  describe('expandNode', (): void => {
    it('enriches the returned nodes with Wikidata titles and QIDs', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const target: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q5',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [factory.quad(item, predicate, target)],
        (query: string): Record<string, Term>[] =>
          query.includes('AS ?count')
            ? [{ p: predicate, count: factory.literal('4') }]
            : [
                { input: item, inputLabel: factory.literal('Douglas Adams') },
                {
                  input: predicate,
                  inputLabel: factory.literal('instance of'),
                },
              ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const actual: QueryResult = await adapter.expandNode(
        credentials,
        new SSet<string>(['<http://www.wikidata.org/entity/Q42>']),
        null,
      );

      // then
      const node: Node | undefined = actual.nodes.get(
        '<http://www.wikidata.org/entity/Q42>',
      );
      assert.ok(node);
      assert.equal(node.properties['qid'], 'Q42');
      assert.equal(node.properties['label'], 'Douglas Adams');
    });
  });

  describe('expandClusterNode', (): void => {
    it('enriches the returned nodes with Wikidata titles and QIDs', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const target: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q5',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [factory.quad(item, predicate, target)],
        (query: string): Record<string, Term>[] =>
          query.includes('AS ?count')
            ? [{ p: predicate, count: factory.literal('4') }]
            : [
                { input: item, inputLabel: factory.literal('Douglas Adams') },
                {
                  input: predicate,
                  inputLabel: factory.literal('instance of'),
                },
              ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const actual: QueryResult = await adapter.expandClusterNode(
        credentials,
        new SSet<string>(['<http://www.wikidata.org/entity/Q42>']),
        new SSet<string>(['<http://www.wikidata.org/entity/Q5>']),
      );

      // then
      const node: Node | undefined = actual.nodes.get(
        '<http://www.wikidata.org/entity/Q42>',
      );
      assert.ok(node);
      assert.equal(node.properties['qid'], 'Q42');
      assert.equal(node.properties['label'], 'Douglas Adams');
    });
  });

  describe('findShortestPath', (): void => {
    it('enriches the returned nodes with Wikidata titles and QIDs', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const target: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q5',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [factory.quad(item, predicate, target)],
        (query: string): Record<string, Term>[] =>
          query.includes('AS ?count')
            ? [{ p: predicate, count: factory.literal('4') }]
            : [
                { input: item, inputLabel: factory.literal('Douglas Adams') },
                {
                  input: predicate,
                  inputLabel: factory.literal('instance of'),
                },
              ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const actual: QueryResult = await adapter.findShortestPath(
        credentials,
        new SSet<string>(['<http://www.wikidata.org/entity/Q42>']),
      );

      // then
      const node: Node | undefined = actual.nodes.get(
        '<http://www.wikidata.org/entity/Q42>',
      );
      assert.ok(node);
      assert.equal(node.properties['qid'], 'Q42');
      assert.equal(node.properties['label'], 'Douglas Adams');
    });
  });

  describe('findNodeByNativeId', (): void => {
    it('enriches the returned nodes with Wikidata titles and QIDs', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const predicate: NamedNode = factory.namedNode(
        'http://www.wikidata.org/prop/direct/P31',
      );
      const target: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q5',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [factory.quad(item, predicate, target)],
        (query: string): Record<string, Term>[] =>
          query.includes('AS ?count')
            ? [{ p: predicate, count: factory.literal('4') }]
            : [
                { input: item, inputLabel: factory.literal('Douglas Adams') },
                {
                  input: predicate,
                  inputLabel: factory.literal('instance of'),
                },
              ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const actual: QueryResult = await adapter.findNodeByNativeId(
        credentials,
        '<http://www.wikidata.org/entity/Q42>',
      );

      // then
      const node: Node | undefined = actual.nodes.get(
        '<http://www.wikidata.org/entity/Q42>',
      );
      assert.ok(node);
      assert.equal(node.properties['qid'], 'Q42');
      assert.equal(node.properties['label'], 'Douglas Adams');
    });
  });

  describe('search', (): void => {
    it('finds a bare QID and adds a title using the default language', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        ...SparqlTestDelegate.credentials,
        databaseType: DatabaseType.wikidata,
      };
      const factory: DataFactory = new DataFactory();
      const item: NamedNode = factory.namedNode(
        'http://www.wikidata.org/entity/Q42',
      );
      const delegate: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (query: string): Record<string, Term>[] =>
          query.includes('SELECT ?node')
            ? [{}, { node: item }]
            : [
                {
                  input: item,
                  inputLabel: factory.literal('Douglas Adams', 'en'),
                },
              ],
      );
      const adapter: WikidataAdapter = new WikidataAdapter(delegate);

      // when
      const result: Node[] = await adapter.search(credentials, 'Q42');

      // then
      assert.equal(result.length, 1);
      assert.equal(result[0]?.properties['qid'], 'Q42');
      assert.equal(result[0]?.properties['label'], 'Douglas Adams');
      assert.match(delegate.bindingQueries[0]?.query ?? '', /entity\/Q42>/);
      assert.match(
        delegate.bindingQueries[1]?.query ?? '',
        /LANG\(\?label\) = "en"/,
      );
    });
  });
});
