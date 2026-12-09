import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Quad, NamedNode } from '@rdfjs/types';
import { Node, Relationship, int } from 'neo4j-driver';
import { DataFactory } from 'rdf-data-factory';
import type { DatabaseSource } from '../data/DatabaseSource';
import type {
  CypherRow,
  GraphSourceDelegate,
  SparqlBinding,
} from '../delegates/GraphSourceDelegate';
import type { GraphRequest } from '../delegates/GraphRequest';
import { RunQueryAction } from '../actions/RunQueryAction';
import { TestHarness } from '../testing/TestHarness.test';
import type { QueryResult } from '../data/QueryResult';
import type { GraphData } from '../data/GraphData';
import { DatabaseGraphSource } from './DatabaseGraphSource';
import type { CanvasData } from '../data/CanvasData';
import type { NodeData } from '../data/NodeData';
import type {
  DatabaseSearchCapabilities,
  ExpansionPreview,
} from '../data/DatabaseSearch';
import type { ProjectConfigurationChange } from '../data/ProjectConfiguration';
import { ForbiddenError } from '../error/ForbiddenError';
import { InvalidDataError } from '../error/InvalidDataError';

async function* rows<T>(...values: T[]): AsyncIterable<T> {
  await Promise.resolve();
  yield* values;
}

function delegate(
  overrides: Partial<GraphSourceDelegate>,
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

function query(
  text: string,
  isTableQuery: boolean = false,
): Extract<GraphRequest, { type: 'query' }> {
  return {
    type: 'query',
    query: { sourceId: 'source', query: text, isTableQuery },
    arguments: {},
  };
}

void test('builds Cypher expansion and normalizes raw Neo4j values', async (): Promise<void> => {
  const source: DatabaseSource = {
    type: 'neo4j',
    id: 'source',
    title: 'Graph',
  };
  const neoNode: Node = new Node(int(2), ['Person'], { count: int(42) }, 'b');
  const edge: Relationship = new Relationship(
    int(5),
    int(1),
    int(2),
    'KNOWS',
    {},
    'ab',
    'a',
    'b',
  );
  const result: QueryResult = await DatabaseGraphSource.execute(
    source,
    {
      type: 'expand',
      nativeIds: ['a'],
      cluster: false,
      neighborIds: [],
      limit: { labels: ['Person'], relationships: ['KNOWS'] },
    },
    delegate({
      executeCypher: (
        id: string,
        text: string,
        parameters: Readonly<Record<string, unknown>>,
      ): Promise<AsyncIterable<CypherRow>> => {
        assert.equal(id, 'source');
        assert.match(text, /elementId\(a\) IN \$nodeIds/);
        assert.deepEqual(parameters, {
          nodeIds: ['a'],
          labels: ['Person'],
          relationships: ['KNOWS'],
        });
        return Promise.resolve(rows<CypherRow>({ b: neoNode, r: edge }));
      },
    }),
    { random: (): number => 0 },
  );
  assert.equal(result.nodes[0].sourceTitle, 'Graph');
  assert.equal(result.nodes[0].properties['count'], 42);
  assert.deepEqual(result.nodes[0].namesInQuery, ['b']);
  assert.equal(result.edges[0].endNodeId, result.nodes[0].id);
});

void test('publishes RAMEN virtual edges through the live canvas and preserves unmatched annotations', async (): Promise<void> => {
  const h: ReturnType<typeof TestHarness.harness> = TestHarness.harness();
  const cypherParameters: Readonly<Record<string, unknown>>[] = [];
  h.storage.room.sources = [
    {
      id: 'source',
      type: 'ramen',
      edgeTitleRules: [{ annotationType: 'part', titleProperty: 'caption' }],
    },
  ];
  h.delegates.source = delegate({
    executeCypher: (
      ...args: Parameters<GraphSourceDelegate['executeCypher']>
    ): Promise<AsyncIterable<CypherRow>> => {
      cypherParameters.push(args[2]);
      return Promise.resolve(
        rows<CypherRow>({
          from: new Node(int(1), ['Work'], {}, 'a'),
          to: new Node(int(2), ['Work'], {}, 'b'),
          annotation: new Node(
            int(3),
            ['Annotation'],
            { type: 'part', caption: 'part of' },
            'note',
          ),
          unmatched: new Node(
            int(4),
            ['Annotation'],
            { type: 'unknown' },
            'unmatched',
          ),
          links: [
            new Relationship(
              int(5),
              int(1),
              int(3),
              'HAS_ANNOTATION',
              {},
              'entry',
              'a',
              'note',
            ),
            new Relationship(
              int(6),
              int(3),
              int(2),
              'REFERS_TO',
              {},
              'exit',
              'note',
              'b',
            ),
          ],
        }),
      );
    },
  });
  const actor: ReturnType<typeof TestHarness.user> = TestHarness.user();
  await h.canvas.bootstrap();
  try {
    await h.canvas.execute(
      actor,
      new RunQueryAction('source', 'MATCH (n) RETURN n', true),
    );
    const graph: GraphData = (await h.canvas.read(actor)).graph;
    assert.deepEqual(
      graph.nodes.map(
        (node: GraphData['nodes'][number]): string => node.nativeId,
      ),
      ['a', 'b', 'unmatched'],
    );
    assert.equal(graph.edges.length, 1);
    assert.partialDeepStrictEqual(graph.edges[0], {
      nativeId: 'annotation_note',
      type: 'part of',
      startNodeId: graph.nodes[0].id,
      endNodeId: graph.nodes[1].id,
      properties: { type: 'part', caption: 'part of' },
    });
    const restored: QueryResult = await DatabaseGraphSource.execute(
      h.storage.room.sources[0],
      { type: 'relationships', nativeIds: [graph.edges[0].nativeId] },
      h.delegates.source,
      h.runtime,
    );
    assert.deepEqual(
      restored.edges.map((edge: GraphData['edges'][number]): string => edge.id),
      [graph.edges[0].id],
    );
    assert.deepEqual(cypherParameters, [{}, { annotationIds: ['note'] }]);
  } finally {
    await h.canvas.destroy(false);
  }
});

void test('formats SPARQL arguments and fills missing binding columns', async (): Promise<void> => {
  const factory: DataFactory = new DataFactory();
  const request: Extract<GraphRequest, { type: 'query' }> = query(
    'SELECT ?label ?extra WHERE { $entity <https://example.test/$segment> ?label }',
    true,
  );
  request.arguments = { entity: 'https://example.test/item', segment: 'A/B' };
  request.argumentTypes = { entity: 'sparqlUri', segment: 'urlPathSegment' };
  const result: QueryResult = await DatabaseGraphSource.execute(
    { type: 'sparql', id: 'source' },
    request,
    delegate({
      executeSparqlBindings: (
        id: string,
        text: string,
      ): Promise<AsyncIterable<SparqlBinding>> => {
        assert.equal(id, 'source');
        assert.equal(
          text,
          'SELECT ?label ?extra WHERE { <https://example.test/item> <https://example.test/A%2FB> ?label }',
        );
        return Promise.resolve(
          rows<SparqlBinding>(
            { label: factory.literal('Berlin') },
            { label: factory.literal('Bonn'), extra: factory.literal('DE') },
          ),
        );
      },
    }),
    { random: (): number => 0 },
  );
  assert.deepEqual(result.table, [
    { label: 'Berlin', extra: null },
    { label: 'Bonn', extra: 'DE' },
  ]);
});

void test('resolves Wikidata names with one binding query and prioritizes the source language', async (): Promise<void> => {
  const factory: DataFactory = new DataFactory();
  const subject: NamedNode = factory.namedNode(
    'http://www.wikidata.org/entity/Q1',
  );
  const predicate: NamedNode = factory.namedNode(
    'http://www.wikidata.org/prop/direct/P31',
  );
  const object: NamedNode = factory.namedNode(
    'http://www.wikidata.org/entity/Q2',
  );
  const result: QueryResult = await DatabaseGraphSource.execute(
    { type: 'wikidata', id: 'source', language: 'de' },
    query('CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }'),
    delegate({
      executeSparqlGraph: (): Promise<AsyncIterable<Quad>> =>
        Promise.resolve(rows<Quad>(factory.quad(subject, predicate, object))),
      executeSparqlBindings: (
        id: string,
        text: string,
      ): Promise<AsyncIterable<SparqlBinding>> => {
        assert.equal(id, 'source');
        assert.match(text, /SELECT \?input \?inputLabel/);
        assert.ok(text.includes('<' + predicate.value + '>'));
        return Promise.resolve(
          rows<SparqlBinding>(
            { input: subject, inputLabel: factory.literal('Universum', 'de') },
            { input: subject, inputLabel: factory.literal('Universe', 'en') },
            {
              input: predicate,
              inputLabel: factory.literal('ist ein(e)'),
              lang: factory.literal('de'),
            },
          ),
        );
      },
    }),
    { random: (): number => 0 },
  );
  assert.equal(result.nodes[0].properties['label'], 'Universum');
  assert.equal(result.nodes[0].properties['qid'], 'Q1');
  assert.equal(result.nodes[1].properties['value'], object.value);
  assert.equal(result.edges[0].type, 'ist ein(e)');
  assert.equal(result.edges[0].endNodeId, result.nodes[1].id);
});

void test('searches and previews Neo4j through raw queries and applies source links to the hits', async (): Promise<void> => {
  const h: ReturnType<typeof TestHarness.harness> = TestHarness.harness();
  const source: DatabaseSource = {
    id: 'source',
    type: 'neo4j',
    nodeConfigurations: [
      {
        type: 'link',
        label: 'Person',
        property: 'slug',
        linkTemplate: 'https://example.test/{{value}}',
        urlEncode: true,
      },
      {
        type: 'image',
        label: 'Person',
        property: 'slug',
        linkTemplate: 'https://example.test/{{value}}.gif',
        valueRegex: '^X',
      },
      {
        type: 'image',
        label: 'Person',
        property: 'slug',
        linkTemplate: 'https://example.test/{{value}}.png',
        valueRegex: '^A/',
        urlEncode: true,
      },
    ],
  };
  h.storage.room.sources = [source];
  h.delegates.source = delegate({
    executeCypher: (
      id: string,
      text: string,
      parameters: Readonly<Record<string, unknown>>,
    ): Promise<AsyncIterable<CypherRow>> => {
      assert.equal(id, 'source');
      if (text === 'SHOW INDEXES') {
        return Promise.resolve(
          rows<CypherRow>(
            {
              type: 'TEXT',
              state: 'ONLINE',
              entityType: 'NODE',
              labelsOrTypes: ['Person'],
              properties: ['name'],
            },
            {
              type: 'RANGE',
              state: 'POPULATING',
              entityType: 'NODE',
              labelsOrTypes: ['Person'],
              properties: ['draft'],
            },
          ),
        );
      }
      if (text.includes('UNION ALL')) {
        assert.match(text, /n.`name` CONTAINS \$searchTerm/);
        assert.deepEqual(parameters, { searchTerm: 'Alice' });
        return Promise.resolve(
          rows<CypherRow>({
            n: new Node(
              int(5),
              ['Person'],
              { name: 'Alice', slug: 'A/B' },
              'a',
            ),
          }),
        );
      }
      assert.deepEqual(parameters, { nodeIds: ['a'] });
      return Promise.resolve(
        rows<CypherRow>({
          id: text.includes('UNWIND') ? 'Person' : 'KNOWS',
          count: int(2),
        }),
      );
    },
  });
  const actor: ReturnType<typeof TestHarness.user> = TestHarness.user();
  await h.canvas.bootstrap();
  try {
    const capabilities: DatabaseSearchCapabilities =
      await h.canvas.getSearchCapabilities(actor, 'source');
    assert.deepEqual(Object.entries(capabilities.fuzzyMatchNodeProperties), [
      ['Person', ['name']],
    ]);
    assert.deepEqual(capabilities.exactMatchNodeProperties, {});
    const nodes: NodeData[] = await h.canvas.search(actor, 'source', 'Alice');
    assert.equal(nodes[0].url, 'https://example.test/A%2FB');
    assert.equal(nodes[0].coverImageUrl, 'https://example.test/A%2FB.png');
    assert.deepEqual(await h.canvas.expandNodePreview(actor, 'a'), {
      labels: [{ id: 'Person', title: 'Person', count: 2 }],
      relationships: [{ id: 'KNOWS', title: 'KNOWS', count: 2 }],
    });
    await assert.rejects(
      h.canvas.search(actor, 'foreign', 'Alice'),
      ForbiddenError,
    );
  } finally {
    await h.canvas.destroy(false);
  }
});

void test('Wikidata resolves Q-ID search hits and preserves predicate identifiers in previews', async (): Promise<void> => {
  const factory: DataFactory = new DataFactory();
  const subject: NamedNode = factory.namedNode(
    'http://www.wikidata.org/entity/Q1',
  );
  const predicate: NamedNode = factory.namedNode(
    'http://www.wikidata.org/prop/direct/P31',
  );
  const object: NamedNode = factory.namedNode(
    'http://www.wikidata.org/entity/Q2',
  );
  const adapter: ReturnType<typeof DatabaseGraphSource.forSource> =
    DatabaseGraphSource.forSource(
      { type: 'wikidata', id: 'source', language: 'de' },
      delegate({
        executeSparqlGraph: (
          id: string,
          text: string,
        ): Promise<AsyncIterable<Quad>> => {
          assert.equal(id, 'source');
          assert.ok(text.includes('<' + subject.value + '>'));
          return Promise.resolve(
            rows<Quad>(factory.quad(subject, predicate, object)),
          );
        },
        executeSparqlBindings: (
          id: string,
          text: string,
        ): Promise<AsyncIterable<SparqlBinding>> => {
          assert.equal(id, 'source');
          if (text.includes('SELECT ?id')) {
            return Promise.resolve(
              rows<SparqlBinding>({
                id: factory.literal('NamedNode'),
                count: factory.literal('2'),
              }),
            );
          }
          if (text.includes('SELECT ?p')) {
            return Promise.resolve(
              rows<SparqlBinding>({
                p: predicate,
                count: factory.literal('2'),
              }),
            );
          }
          return Promise.resolve(
            rows<SparqlBinding>(
              {
                input: subject,
                inputLabel: factory.literal('Universum', 'de'),
              },
              {
                input: predicate,
                inputLabel: factory.literal('ist ein(e)', 'de'),
              },
            ),
          );
        },
      }),
      { random: (): number => 0 },
    );
  assert.equal(
    (await adapter.search('q1'))[0].properties['label'],
    'Universum',
  );
  const preview: ExpansionPreview = await adapter.expandNodePreview([
    '<' + subject.value + '>',
  ]);
  assert.deepEqual(preview.relationships, [
    { id: '<' + predicate.value + '>', title: 'ist ein(e)', count: 2 },
  ]);
});

void test('delegates authorized project configuration writes and refreshes the current node links', async (): Promise<void> => {
  const h: ReturnType<typeof TestHarness.harness> = TestHarness.harness();
  const data: CanvasData = TestHarness.canvasData();
  data.graph.nodes[0].properties['slug'] = 'A/B';
  h.storage.data = data;
  const changes: ProjectConfigurationChange[] = [];
  h.delegates.storage.configureProject = (
    projectId: string,
    change: ProjectConfigurationChange,
  ): Promise<void> => {
    assert.equal(projectId, 'project');
    changes.push(change);
    if (change.type === 'setNodeConfigurations') {
      h.storage.room.sources[0].nodeConfigurations = change.configurations;
    }
    return Promise.resolve();
  };
  await h.canvas.bootstrap();
  const actor: ReturnType<typeof TestHarness.user> = TestHarness.user();
  const change: ProjectConfigurationChange = {
    type: 'setNodeConfigurations',
    sourceId: 'source',
    configurations: [
      {
        type: 'link',
        label: data.graph.nodes[0].labels[0],
        property: 'slug',
        linkTemplate: 'https://example.test/{{value}}',
        urlEncode: true,
      },
    ],
  };
  try {
    await assert.rejects(
      h.canvas.configureProject(TestHarness.user('outsider'), change),
      ForbiddenError,
    );
    await assert.rejects(
      h.canvas.configureProject(actor, {
        type: 'setRamenEdgeTitleRules',
        sourceId: 'source',
        rules: [],
      }),
      InvalidDataError,
    );
    await assert.rejects(
      h.canvas.configureProject(actor, { ...change, sourceId: 'foreign' }),
      ForbiddenError,
    );
    assert.deepEqual(changes, []);
    await h.canvas.configureProject(actor, change);
    assert.deepEqual(changes, [change]);
    assert.notEqual(changes[0], change);
    assert.equal(
      (await h.canvas.read(actor)).graph.nodes[0].url,
      'https://example.test/A%2FB',
    );
  } finally {
    await h.canvas.destroy(false);
  }
});
