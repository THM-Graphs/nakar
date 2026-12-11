import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  int,
  Node as NativeNode,
  Record as Neo4jRecord,
  type RecordShape,
  Relationship,
} from 'neo4j-driver';
import {
  type Credentials,
  DatabaseType,
  type Edge,
  LimitConfig,
  LimitConfigCollectionType,
  LimitConfigType,
  type QueryResult,
  RamenAdapter,
} from 'nakar-core/graph-database';
import { Neo4jTestDelegate } from '../../testing/Neo4jTestDelegate.test';

describe('RamenAdapter', (): void => {
  describe('executeQuery', (): void => {
    it('collapses a complete annotation into one edge with its configured title', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        databaseType: DatabaseType.ramen,
        nakarId: 'neo4j-test',
        nakarTitle: null,
        connectionUrl: 'bolt://neo4j.example',
        username: null,
        password: null,
        database: 'test',
      };
      const start: NativeNode = new NativeNode(int(1), ['Person'], {}, 'start');
      const end: NativeNode = new NativeNode(int(2), ['Person'], {}, 'end');
      const annotation: NativeNode = new NativeNode(
        int(3),
        ['Annotation'],
        { type: 'citation', caption: 'quoted by' },
        'annotation',
      );
      const incoming: Relationship = new Relationship(
        int(4),
        int(1),
        int(3),
        'HAS_ANNOTATION',
        {},
        'incoming',
        'start',
        'annotation',
      );
      const outgoing: Relationship = new Relationship(
        int(5),
        int(3),
        int(2),
        'REFERS_TO',
        {},
        'outgoing',
        'annotation',
        'end',
      );
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(
            ['projection'],
            [[start, end, annotation, incoming, outgoing]],
          ),
        ],
      );
      const adapter: RamenAdapter = new RamenAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        credentials,
        'RETURN projection',
        [],
        new LimitConfig(
          LimitConfigType.default,
          LimitConfigCollectionType.graphElements,
        ),
        {
          ramenEdgeTitles: [
            { annotationType: 'citation', titleProperty: 'caption' },
          ],
          nodeConfigurations: [],
          databaseType: DatabaseType.ramen,
        },
      );

      // then
      assert.deepEqual(result.nodes.toKeyArray(), ['start', 'end']);
      assert.deepEqual(result.relationships.toKeyArray(), [
        'annotation_annotation',
      ]);
      const edge: Edge | undefined = result.relationships.get(
        'annotation_annotation',
      );
      assert.ok(edge);
      assert.equal(edge.type, 'quoted by');
      assert.equal(edge.startNodeId, 'start');
      assert.equal(edge.endNodeId, 'end');
      assert.equal(edge.properties['type'], 'citation');
      assert.equal(edge.source, credentials);
    });

    it('uses the annotation type when its title property is blank', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        databaseType: DatabaseType.ramen,
        nakarId: 'neo4j-test',
        nakarTitle: null,
        connectionUrl: 'bolt://neo4j.example',
        username: null,
        password: null,
        database: 'test',
      };
      const start: NativeNode = new NativeNode(int(1), ['Person'], {}, 'start');
      const end: NativeNode = new NativeNode(int(2), ['Person'], {}, 'end');
      const annotation: NativeNode = new NativeNode(
        int(3),
        ['Annotation'],
        { type: 'citation', caption: 'quoted by' },
        'annotation',
      );
      const incoming: Relationship = new Relationship(
        int(4),
        int(1),
        int(3),
        'HAS_ANNOTATION',
        {},
        'incoming',
        'start',
        'annotation',
      );
      const outgoing: Relationship = new Relationship(
        int(5),
        int(3),
        int(2),
        'REFERS_TO',
        {},
        'outgoing',
        'annotation',
        'end',
      );
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(
            ['projection'],
            [[start, end, annotation, incoming, outgoing]],
          ),
        ],
      );
      const adapter: RamenAdapter = new RamenAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        credentials,
        'RETURN projection',
        [],
        new LimitConfig(
          LimitConfigType.default,
          LimitConfigCollectionType.graphElements,
        ),
        {
          ramenEdgeTitles: [{ annotationType: 'citation', titleProperty: ' ' }],
          nodeConfigurations: [],
          databaseType: DatabaseType.ramen,
        },
      );

      // then
      assert.equal(
        result.relationships.get('annotation_annotation')?.type,
        'citation',
      );
    });

    it('preserves an annotation with no outgoing reference', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        databaseType: DatabaseType.ramen,
        nakarId: 'neo4j-test',
        nakarTitle: null,
        connectionUrl: 'bolt://neo4j.example',
        username: null,
        password: null,
        database: 'test',
      };
      const start: NativeNode = new NativeNode(int(1), ['Person'], {}, 'start');
      const end: NativeNode = new NativeNode(int(2), ['Person'], {}, 'end');
      const annotation: NativeNode = new NativeNode(
        int(3),
        ['Annotation'],
        { type: 'citation', caption: 'quoted by' },
        'annotation',
      );
      const incoming: Relationship = new Relationship(
        int(4),
        int(1),
        int(3),
        'HAS_ANNOTATION',
        {},
        'incoming',
        'start',
        'annotation',
      );
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(['projection'], [[start, end, annotation, incoming]]),
        ],
      );
      const adapter: RamenAdapter = new RamenAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        credentials,
        'RETURN projection',
        [],
        new LimitConfig(
          LimitConfigType.default,
          LimitConfigCollectionType.graphElements,
        ),
        {
          ramenEdgeTitles: [
            { annotationType: 'citation', titleProperty: 'caption' },
          ],
          nodeConfigurations: [],
          databaseType: DatabaseType.ramen,
        },
      );

      // then
      assert.equal(result.nodes.has('annotation'), true);
      assert.deepEqual(result.relationships.toKeyArray(), ['incoming']);
    });

    it('returns table results without attempting to collapse annotations', async (): Promise<void> => {
      // given
      const credentials: Credentials = {
        databaseType: DatabaseType.ramen,
        nakarId: 'neo4j-test',
        nakarTitle: null,
        connectionUrl: 'bolt://neo4j.example',
        username: null,
        password: null,
        database: 'test',
      };
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(['projection'], ['value']),
        ],
      );
      const adapter: RamenAdapter = new RamenAdapter(delegate);

      // when
      const result: QueryResult = await adapter.executeQuery(
        credentials,
        'RETURN projection',
        [],
        new LimitConfig(
          LimitConfigType.default,
          LimitConfigCollectionType.tableData,
        ),
        {
          ramenEdgeTitles: [
            { annotationType: 'citation', titleProperty: 'caption' },
          ],
          nodeConfigurations: [],
          databaseType: DatabaseType.ramen,
        },
      );

      // then
      assert.deepEqual(result.tableData[0]?.toRecord(), {
        projection: 'value',
      });
    });

    it('rejects Neo4j credentials before invoking the delegate', async (): Promise<void> => {
      // given
      const delegate: Neo4jTestDelegate = new Neo4jTestDelegate(
        (): Neo4jRecord<RecordShape<string, unknown>>[] => [
          new Neo4jRecord(['projection'], ['value']),
        ],
      );
      const adapter: RamenAdapter = new RamenAdapter(delegate);

      // then
      await assert.rejects(
        adapter.executeQuery(
          Neo4jTestDelegate.credentials,
          'RETURN projection',
          [],
          new LimitConfig(
            LimitConfigType.default,
            LimitConfigCollectionType.graphElements,
          ),
        ),
        /Ramen credentials are required/,
      );
      assert.equal(delegate.queries.length, 0);
    });
  });
});
