import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Quad, Term } from '@rdfjs/types';
import { Record as Neo4jRecord, type RecordShape } from 'neo4j-driver';
import { DataFactory } from 'rdf-data-factory';
import { SSet } from 'nakar-core/set';
import {
  DatabaseType,
  type ExpandNodePreviewResult,
  GraphDatabase,
  LimitConfig,
  LimitConfigCollectionType,
  LimitConfigType,
  type Node,
  type QueryResult,
  type SearchCapabilities,
} from 'nakar-core/graph-database';
import { Neo4jTestDelegate } from './testing/Neo4jTestDelegate.test';
import { SparqlTestDelegate } from './testing/SparqlTestDelegate.test';
describe('GraphDatabase', (): void => {
  describe('validateDatabaseConnectionUrl', (): void => {
    it('accepts Bolt and HTTPS URLs for their respective database families', (): void => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // then
      assert.doesNotThrow((): void => {
        database.validateDatabaseConnectionUrl(
          'bolt+s://neo4j.example',
          DatabaseType.ramen,
        );
      });
      assert.doesNotThrow((): void => {
        database.validateDatabaseConnectionUrl(
          'https://sparql.example/query',
          DatabaseType.wikidata,
        );
      });
    });

    it('rejects malformed or missing URLs', (): void => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // then
      assert.throws((): void => {
        database.validateDatabaseConnectionUrl(null, DatabaseType.neo4j);
      }, /Invalid connection URL/);
    });

    it('rejects a protocol from a different database family', (): void => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // then
      assert.throws((): void => {
        database.validateDatabaseConnectionUrl(
          'https://example.test',
          DatabaseType.neo4j,
        );
      }, /Unsupported connection URL/);
    });
  });

  describe('executeQuery', (): void => {
    it('routes each query to the delegate for its database type', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(['value'], ['neo4j']),
        ],
      );
      const factory: DataFactory = new DataFactory();
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [{ value: factory.literal('sparql') }],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);
      const limit: LimitConfig = new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.tableData,
      );

      // when
      const neo4jResult: QueryResult = await database.executeQuery(
        Neo4jTestDelegate.credentials,
        'RETURN value',
        [],
        limit,
      );
      const sparqlResult: QueryResult = await database.executeQuery(
        SparqlTestDelegate.credentials,
        'SELECT ?value WHERE {}',
        [],
        limit,
      );

      // then
      assert.equal(neo4jResult.tableData[0]?.get('value'), 'neo4j');
      assert.equal(sparqlResult.tableData[0]?.get('value'), 'sparql');
      assert.deepEqual(
        neo4j.queries.map((entry: { query: string }): string => entry.query),
        ['RETURN value'],
      );
      assert.deepEqual(
        sparql.bindingQueries.map(
          (entry: { query: string }): string => entry.query,
        ),
        ['SELECT ?value WHERE {}'],
      );
    });
  });

  describe('testDatabaseConnection', (): void => {
    it('reports stats from a successful probe', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: { success: boolean; message: string } =
        await database.testDatabaseConnection(SparqlTestDelegate.credentials);

      // then
      assert.deepEqual(result, {
        success: true,
        message: 'Success: Nodes: null, Relationships: 0.',
      });
      assert.equal(sparql.bindingQueries.length, 2);
    });

    it('reports the name and message of a delegate error', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => {
          throw new Error('unavailable');
        },
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: { success: boolean; message: string } =
        await database.testDatabaseConnection(SparqlTestDelegate.credentials);

      // then
      assert.deepEqual(result, {
        success: false,
        message: 'Error: unavailable',
      });
    });
  });

  describe('loadConnectingRelationships', (): void => {
    it('uses a quad query for a SPARQL connection', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: QueryResult = await database.loadConnectingRelationships(
        SparqlTestDelegate.credentials,
        new SSet<string>(['<https://example.test/first>']),
      );

      // then
      assert.equal(result.relationships.size, 1);
      assert.match(
        sparql.quadQueries[0]?.query ?? '',
        /VALUES \?o \{ <https:\/\/example.test\/first> \}/,
      );
      assert.equal(neo4j.queries.length, 0);
    });
  });

  describe('expandNode', (): void => {
    it('forwards selected relationship and label filters', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      await database.expandNode(
        SparqlTestDelegate.credentials,
        new SSet<string>(['<https://example.test/first>']),
        {
          relationships: new SSet<string>(['<https://example.test/p>']),
          labels: new SSet<string>(['Literal']),
        },
      );

      // then
      assert.match(
        sparql.quadQueries[0]?.query ?? '',
        /allowedPredicate1 IN .* \|\| isLiteral\(\?o1\)/,
      );
    });
  });

  describe('expandNodePreview', (): void => {
    it('resolves an empty selection without a database call', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: ExpandNodePreviewResult = await database.expandNodePreview(
        SparqlTestDelegate.credentials,
        new SSet<string>(),
      );

      // then
      assert.deepEqual(result.labels, []);
      assert.deepEqual(result.relationships, []);
      assert.equal(sparql.bindingQueries.length, 0);
    });
  });

  describe('getSearchCapabilities', (): void => {
    it('returns SPARQL capabilities without querying Neo4j indexes', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: SearchCapabilities = await database.getSearchCapabilities(
        SparqlTestDelegate.credentials,
      );

      // then
      assert.equal(result.canExactMatchNativeId, true);
      assert.equal(result.exactMatchNodeProperties.size, 0);
      assert.equal(neo4j.queries.length, 0);
    });
  });

  describe('search', (): void => {
    it('returns the matching RDF node for a SPARQL connection', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const found: Node[] = await database.search(
        SparqlTestDelegate.credentials,
        'https://example.test/first',
      );

      // then
      assert.equal(found.length, 1);
      assert.equal(found[0]?.nativeId, '<https://example.test/first>');
    });
  });

  describe('findNodeByNativeId', (): void => {
    it('returns the requested node without its neighbors', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: QueryResult = await database.findNodeByNativeId(
        SparqlTestDelegate.credentials,
        '<https://example.test/first>',
      );

      // then
      assert.deepEqual(result.nodes.toKeyArray(), [
        '<https://example.test/first>',
      ]);
      assert.equal(result.relationships.size, 0);
    });
  });

  describe('expandClusterNode', (): void => {
    it('includes the selected neighbor in the expanded query', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: QueryResult = await database.expandClusterNode(
        SparqlTestDelegate.credentials,
        new SSet<string>(['<https://example.test/first>']),
        new SSet<string>(['<https://example.test/second>']),
      );

      // then
      assert.match(
        sparql.quadQueries[0]?.query ?? '',
        /VALUES \?neighbor \{ <https:\/\/example.test\/second> \}/,
      );
      assert.equal(result.relationships.size, 1);
    });
  });

  describe('findRelationshipsByIds', (): void => {
    it('returns an empty result without a query for an empty selection', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: QueryResult = await database.findRelationshipsByIds(
        SparqlTestDelegate.credentials,
        [],
      );

      // then
      assert.equal(result.size, 0);
      assert.equal(sparql.quadQueries.length, 0);
    });
  });

  describe('findShortestPath', (): void => {
    it('dispatches a path query and preserves its graph result', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      const result: QueryResult = await database.findShortestPath(
        SparqlTestDelegate.credentials,
        new SSet<string>([
          '<https://example.test/first>',
          '<https://example.test/second>',
        ]),
      );

      // then
      assert.match(
        sparql.quadQueries[0]?.query ?? '',
        /FILTER\(\?source != \?target\)/,
      );
      assert.equal(result.relationships.size, 1);
    });
  });

  describe('testConnection', (): void => {
    it('uses the correct probe for a Neo4j connection', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const factory: DataFactory = new DataFactory();
      const triple: Quad = factory.quad(
        factory.namedNode('https://example.test/first'),
        factory.namedNode('https://example.test/p'),
        factory.namedNode('https://example.test/second'),
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [triple],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      await database.testConnection(Neo4jTestDelegate.credentials);

      // then
      assert.match(
        neo4j.queries[0]?.query ?? '',
        /RETURN elementId\(n\) LIMIT 1/,
      );
      assert.equal(sparql.bindingQueries.length, 0);
    });
  });

  describe('shutdown', (): void => {
    it('closes the shared Neo4j and Ramen delegate once', async (): Promise<void> => {
      // given
      const neo4j: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [],
      );
      const sparql: SparqlTestDelegate = new SparqlTestDelegate(
        (): Quad[] => [],
        (): Record<string, Term>[] => [],
      );
      const database: GraphDatabase = new GraphDatabase(neo4j, sparql);

      // when
      await database.shutdown();

      // then
      assert.equal(neo4j.shutdownCount, 1);
    });
  });
});
