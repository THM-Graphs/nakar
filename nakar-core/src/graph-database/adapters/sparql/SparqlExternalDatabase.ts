import { IriValidationStrategy, validateIri } from 'validate-iri';
import { SMap } from 'nakar-core/map';
import { SSet } from 'nakar-core/set';
import type { GraphDatabaseAdapter } from '../../GraphDatabaseAdapter';
import type { Credentials } from '../../data/Credentials';
import type { Node } from '../../data/Node';
import type { SearchCapabilities } from '../../data/SearchCapabilities';
import { QueryResult } from '../../data/QueryResult';
import { ExpandNodePreviewResult } from '../../data/ExpandNodePreviewResult';
import type { Stats } from '../../data/Stats';
import { LimitConfig } from '../../data/LimitConfig';
import type { EdgeStats } from '../../data/EdgeStats';
import { QueryEngine } from '@comunica/query-sparql';
import type { BindingsStream } from '@comunica/types';
import type { AsyncIterator } from 'asynciterator';
import type { Edge } from '../../data/Edge';
import { LimitConfigType } from '../../data/LimitConfigType';
import { LimitConfigCollectionType } from '../../data/LimitConfigCollectionType';
import type { LabelStats } from '../../data/LabelStats';
import { ExpandNodePreviewResultEntry } from '../../data/ExpandNodePreviewResultEntry';
import type {
  Bindings,
  Literal,
  Quad,
  Quad_Object,
  Quad_Predicate,
  Quad_Subject,
  Term,
  Variable,
} from '@rdfjs/types';
import toNT from '@rdfjs/to-ntriples';
import { match } from 'ts-pattern';
import type { SparqlLabel } from './SparqlLabel';
import type { QueryArgument } from '../../data/QueryArgument';
import { QueryArgumentDataType } from '../../data/QueryArgumentDataType';

export class SparqlExternalDatabase implements GraphDatabaseAdapter {
  protected _queryEngine: QueryEngine | null = null;

  public constructor(
    private readonly _postProcessRule: ((node: Node) => void) | null = null,
  ) {}

  public async executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
  ): Promise<QueryResult> {
    return await this._executeQuery(
      credentials,
      query,
      queryArguments,
      limitConfig,
    );
  }

  public async loadConnectingRelationships(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    return await this._loadConnectingRelationships(credentials, nodeIds);
  }

  public async expandNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    limit: {
      relationships: SSet<string>;
      labels: SSet<string>;
    } | null,
  ): Promise<QueryResult> {
    return await this._expandNode(credentials, nodeIds, limit);
  }

  public async expandNodePreview(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<ExpandNodePreviewResult> {
    return await this._expandNodePreview(credentials, nodeIds);
  }

  public async testConnection(credentials: Credentials): Promise<void> {
    await this._testConnection(credentials);
  }

  public async getStats(credentials: Credentials): Promise<Stats> {
    return await this._getStats(credentials);
  }

  public async getSearchCapabilities(): Promise<SearchCapabilities> {
    return await this._getSearchCapabilities();
  }

  public async search(
    credentials: Credentials,
    searchTerm: string,
  ): Promise<Node[]> {
    return await this._search(credentials, searchTerm);
  }

  public async findNodeByNativeId(
    credentials: Credentials,
    nativeNodeId: string,
  ): Promise<QueryResult> {
    return await this._findNodeByNativeId(credentials, nativeNodeId);
  }

  public async expandClusterNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
  ): Promise<QueryResult> {
    return await this._expandClusterNode(credentials, nodeIds, neighbors);
  }

  public async findRelationshipsByIds(
    credentials: Credentials,
    relationshipIds: string[],
  ): Promise<QueryResult> {
    return await this._findRelationshipsByIds(credentials, relationshipIds);
  }

  public async findShortestPath(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    return await this._findShortestPath(credentials, nodeIds);
  }

  public async shutdown(): Promise<void> {
    await this._shutdown();
  }

  protected async _loadConnectingRelationships(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    const uriList: string = nodeIds.toArray().join(' ');
    const result: QueryResult = await this._executeQuery(
      credentials,
      `
CONSTRUCT {
  ?s ?p ?o .
}
WHERE {
  VALUES ?s { ${uriList} }
  VALUES ?o { ${uriList} }

  ?s ?p ?o .
}
    `,
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );
    return result;
  }

  protected async _expandNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    limit: {
      relationships: SSet<string>;
      labels: SSet<string>;
    } | null,
  ): Promise<QueryResult> {
    if (limit == null) {
      return await this._executeQuery(
        credentials,
        `
CONSTRUCT {
  ?node ?p1 ?o1 .
  ?o2 ?p2 ?node .
}
WHERE {
  VALUES ?node { ${nodeIds.toArray().join(' ')} }
  {
    ?node ?p1 ?o1 .
  }
  UNION
  {
    ?o2 ?p2 ?node .
  }
}
LIMIT ${LimitConfig.maximalPreviewElements}
    `,
        [],
        new LimitConfig(
          LimitConfigType.preview,
          LimitConfigCollectionType.graphElements,
        ),
      );
    } else {
      const relationshipParts: string[] = limit.relationships.toArray();
      const hasRelationshipFilter: boolean = relationshipParts.length > 0;

      const labelFilterFunctions: string[] = [];
      for (const label of this._possibleLabels()) {
        if (limit.labels.has(label)) {
          const filterFn: string = match(label)
            .with('NamedNode', (): string => 'isIRI')
            .with('BlankNode', (): string => 'isBlank')
            .with('Literal', (): string => 'isLiteral')
            .exhaustive();
          labelFilterFunctions.push(filterFn);
        }
      }

      const outgoingFilterParts: string[] = [];
      const incomingFilterParts: string[] = [];
      if (hasRelationshipFilter) {
        outgoingFilterParts.push(
          `?allowedPredicate1 IN (${relationshipParts.join(', ')})`,
        );
        incomingFilterParts.push(
          `?allowedPredicate2 IN (${relationshipParts.join(', ')})`,
        );
      }
      for (const fn of labelFilterFunctions) {
        outgoingFilterParts.push(`${fn}(?o1)`);
        incomingFilterParts.push(`${fn}(?o2)`);
      }

      const outgoingFilter: string =
        outgoingFilterParts.length > 0
          ? outgoingFilterParts.join(' || ')
          : 'false';
      const incomingFilter: string =
        incomingFilterParts.length > 0
          ? incomingFilterParts.join(' || ')
          : 'false';

      return await this._executeQuery(
        credentials,
        `
CONSTRUCT {
  ?node ?allowedPredicate1 ?o1 .
  ?o2 ?allowedPredicate2 ?node .
}
WHERE {
  VALUES ?node { ${nodeIds.toArray().join(' ')} }
  {
    ?node ?allowedPredicate1 ?o1 .
    FILTER(${outgoingFilter})
  }
  UNION
  {
    ?o2 ?allowedPredicate2 ?node .
    FILTER(${incomingFilter})
  }
}
LIMIT ${LimitConfig.maximalElements}
    `,
        [],
        new LimitConfig(
          LimitConfigType.default,
          LimitConfigCollectionType.graphElements,
        ),
      );
    }
  }

  protected async _expandNodePreview(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<ExpandNodePreviewResult> {
    if (nodeIds.size === 0) {
      return ExpandNodePreviewResult.empty();
    }

    const task1: () => Promise<Bindings[]> = async (): Promise<Bindings[]> => {
      const result: BindingsStream = await this._runGenericSparqlQuery(
        credentials,
        `
SELECT
  (?NamedNode1 + ?NamedNode2 AS ?NamedNode)
  (?BlankNode1 + ?BlankNode2 AS ?BlankNode)
  (?Literal1 + ?Literal2 AS ?Literal)
WHERE {
  {
    SELECT
      (SUM(IF(isIRI(?n), 1, 0)) AS ?NamedNode1)
      (SUM(IF(isBlank(?n), 1, 0)) AS ?BlankNode1)
      (SUM(IF(isLiteral(?n), 1, 0)) AS ?Literal1)
    WHERE {
      VALUES ?s { ${nodeIds.toArray().join(' ')} }
      ?s ?p ?n
    }
  }

  {
    SELECT
      (SUM(IF(isIRI(?n), 1, 0)) AS ?NamedNode2)
      (SUM(IF(isBlank(?n), 1, 0)) AS ?BlankNode2)
      (SUM(IF(isLiteral(?n), 1, 0)) AS ?Literal2)
    WHERE {
      VALUES ?s { ${nodeIds.toArray().join(' ')} }
      ?n ?p ?s
    }
  }
}
    `,
      );
      const array: Bindings[] = await result.toArray();

      return array;
    };

    const task2: () => Promise<Bindings[]> = async (): Promise<Bindings[]> => {
      const result: BindingsStream = await this._runGenericSparqlQuery(
        credentials,
        `
SELECT ?p (SUM(?c) AS ?count)
WHERE {
  {
    SELECT ?p (COUNT(*) AS ?c)
    WHERE {
      VALUES ?s { ${nodeIds.toArray().join(' ')} }
      ?s ?p ?o
    }
    GROUP BY ?p
  }
  UNION
  {
    SELECT ?p (COUNT(*) AS ?c)
    WHERE {
      VALUES ?s { ${nodeIds.toArray().join(' ')} }
      ?o ?p ?s
    }
    GROUP BY ?p
  }
}
GROUP BY ?p
ORDER BY DESC(?count)
    `,
      );
      const array: Bindings[] = await result.toArray();

      return array;
    };

    // Parallel
    // const [labelData, relsResult]: [Bindings[], Bindings[]] =
    //   await Promise.all([task1(), task2()]);

    // Sequential
    const [labelData, relsResult]: [Bindings[], Bindings[]] = [
      await task1(),
      await task2(),
    ];

    const labelResult: ExpandNodePreviewResultEntry[] = [];
    if (labelData.length === 1) {
      const namedNodeCount: number = parseInt(
        labelData[0].get('NamedNode')?.value ?? '0',
      );
      const blankNodeCount: number = parseInt(
        labelData[0].get('BlankNode')?.value ?? '0',
      );
      const literalCount: number = parseInt(
        labelData[0].get('Literal')?.value ?? '0',
      );

      if (namedNodeCount > 0) {
        labelResult.push(
          new ExpandNodePreviewResultEntry({
            identificator: 'NamedNode' satisfies SparqlLabel,
            title: 'NamedNode' satisfies SparqlLabel,
            count: namedNodeCount,
          }),
        );
      }
      if (blankNodeCount > 0) {
        labelResult.push(
          new ExpandNodePreviewResultEntry({
            identificator: 'BlankNode' satisfies SparqlLabel,
            title: 'BlankNode' satisfies SparqlLabel,
            count: blankNodeCount,
          }),
        );
      }
      if (literalCount > 0) {
        labelResult.push(
          new ExpandNodePreviewResultEntry({
            identificator: 'Literal' satisfies SparqlLabel,
            title: 'Literal' satisfies SparqlLabel,
            count: literalCount,
          }),
        );
      }
    }

    const relationshipResults: ExpandNodePreviewResultEntry[] = [];
    for (const bindings of relsResult) {
      const term: Term | null = bindings.get('p') ?? null;
      if (term == null) {
        continue;
      }
      const sparqlRef: string = toNT(term);
      const countTerm: Term | null = bindings.get('count') ?? null;
      if (countTerm == null) {
        continue;
      }
      const count: number = parseInt(countTerm.value);
      if (isNaN(count)) {
        continue;
      }

      relationshipResults.push(
        new ExpandNodePreviewResultEntry({
          identificator: sparqlRef,
          title: sparqlRef,
          count: count,
        }),
      );
    }

    return new ExpandNodePreviewResult(labelResult, relationshipResults);
  }

  protected async _testConnection(credentials: Credentials): Promise<void> {
    await this._executeQuery(
      credentials,
      'SELECT ?s WHERE { ?s ?p ?o } LIMIT 1',
      [],
      new LimitConfig(
        LimitConfigType.preview,
        LimitConfigCollectionType.tableData,
      ),
    );
  }

  protected async _getStats(credentials: Credentials): Promise<Stats> {
    const [relationshipTypes, relationshipCount]: [EdgeStats[], number] =
      await Promise.all([
        this._loadRelationshipTypes(credentials),
        this._loadRelationshipsCount(credentials),
      ]);
    const labels: LabelStats[] = this._possibleLabels().map(
      (label: SparqlLabel): LabelStats => ({
        label: label,
        exploreQuery: this._getExploreQueryForLabel(label),
      }),
    );

    return {
      relTypeCount: relationshipTypes.length,
      labelCount: labels.length,
      relCount: relationshipCount,
      nodeCount: null, // TODO
      labels: labels,
      rels: relationshipTypes,
    };
  }

  protected async _getSearchCapabilities(): Promise<SearchCapabilities> {
    // TODO
    return await Promise.resolve({
      canExactMatchNativeId: true,
      canExactMatchLabel: false,
      exactMatchNodeProperties: new SMap(),
      fuzzyMatchNodeProperties: new SMap(),
      special: new SSet<string>(),
    });
  }

  protected async _search(
    credentials: Credentials,
    searchTerm: string,
  ): Promise<Node[]> {
    let url: URL;
    try {
      url = new URL(searchTerm);
    } catch {
      return [];
    }

    const uri: string = url.toString();

    const result: QueryResult = await this._executeQuery(
      credentials,
      `
CONSTRUCT {
  ?node ?p ?o .
  ?s ?p ?node .
}
WHERE {
  VALUES ?node { <${uri}> }
  {
    ?node ?p ?o .
  }
  UNION
  {
    ?s ?p ?node .
  }
}
LIMIT 1
      `,
      [],
      new LimitConfig(
        LimitConfigType.preview,
        LimitConfigCollectionType.graphElements,
      ),
    );

    const node: Node | undefined = result.nodes.get(`<${uri}>`);

    return node != null ? [node] : [];
  }

  protected async _findNodeByNativeId(
    credentials: Credentials,
    nativeNodeId: string,
  ): Promise<QueryResult> {
    const result: QueryResult = await this._executeQuery(
      credentials,
      `
CONSTRUCT {
  ?node ?p ?o .
  ?s ?p ?node .
}
WHERE {
  VALUES ?node { ${nativeNodeId} }
  {
    ?node ?p ?o .
  }
  UNION
  {
    ?s ?p ?node .
  }
}
LIMIT 1
      `,
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );

    const node: Node | undefined = result.nodes.get(nativeNodeId);

    if (node == null) {
      return QueryResult.empty();
    }

    const nodes: SMap<string, Node> = new SMap<string, Node>();
    nodes.set(nativeNodeId, node);

    return new QueryResult(nodes, new SMap(), [], false);
  }

  protected async _expandClusterNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
  ): Promise<QueryResult> {
    return await this._executeQuery(
      credentials,
      `
CONSTRUCT {
  ?n ?p ?neighbor .
  ?neighbor ?p ?n .
}
WHERE {
  VALUES ?n { ${nodeIds.toArray().join(' ')} }
  VALUES ?neighbor { ${neighbors.toArray().join(' ')} }
  {
    ?n ?p ?neighbor .
  }
  UNION
  {
    ?neighbor ?p ?n .
  }
}
      `,
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );
  }

  protected async _findRelationshipsByIds(
    credentials: Credentials,
    relationshipIds: string[],
  ): Promise<QueryResult> {
    const triplePatterns: string[] = relationshipIds.map(
      (id: string): string => {
        const parts: string[] = id
          .split(':')
          .map((part: string): string => this._decodeBase64(part));
        const s: string = parts[0];
        const p: string = parts[1];
        const o: string = parts[2];
        return `(${s} ${p} ${o})`;
      },
    );

    if (triplePatterns.length === 0) {
      return QueryResult.empty();
    }

    const result: QueryResult = await this._executeQuery(
      credentials,
      `
CONSTRUCT {
  ?s ?p ?o .
}
WHERE {
  VALUES (?s ?p ?o) {
    ${triplePatterns.join('\n    ')}
  }
  ?s ?p ?o .
}
      `,
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );

    return result;
  }

  protected async _findShortestPath(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    const result: QueryResult = await this._executeQuery(
      credentials,
      `
CONSTRUCT {
  ?source ?p ?target .
  ?source ?p11 ?middle .
  ?middle ?p21 ?target .
  ?source ?p12 ?middle .
  ?target ?p22 ?middle .
  ?middle ?p13 ?source .
  ?middle ?p23 ?target .
}
WHERE {
  VALUES ?source { ${nodeIds.toArray().join(' ')} }
  VALUES ?target { ${nodeIds.toArray().join(' ')} }

  FILTER(?source != ?target)

  {
    ?source ?p ?target .
  }
  UNION
  {
    ?source ?p11 ?middle .
    ?middle ?p21 ?target .

    FILTER(?middle != ?source)
    FILTER(?middle != ?target)
  }
  UNION
  {
    ?source ?p12 ?middle .
    ?target ?p22 ?middle .

    FILTER(?middle != ?source)
    FILTER(?middle != ?target)
  }
  UNION
  {
    ?middle ?p13 ?source .
    ?middle ?p23 ?target .

    FILTER(?middle != ?source)
    FILTER(?middle != ?target)
  }
}
`,
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );

    return result;
  }

  protected async _shutdown(): Promise<void> {
    await Promise.resolve();
  }

  protected async _executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
  ): Promise<QueryResult> {
    const url: URL = this._assertConnectionUrl(credentials);

    const myEngine: QueryEngine = this._getOrCreateSharedQueryEngine();
    const queryWithArguments: string = this._applyParametersToQuery(
      query,
      queryArguments,
    );
    const limit: number = limitConfig.getLimit();

    return await match(limitConfig.collectionType)
      .returnType<Promise<QueryResult>>()
      .with(
        LimitConfigCollectionType.graphElements,
        async (): Promise<QueryResult> => {
          const bindingsStream: AsyncIterator<Quad> = await myEngine.queryQuads(
            queryWithArguments,
            {
              sources: [
                {
                  type: 'sparql',
                  value: url.toString(),
                },
              ],
            },
          );

          const nodes: SMap<string, Node> = new SMap<string, Node>();
          const relationships: SMap<string, Edge> = new SMap<string, Edge>();

          for await (const quad of bindingsStream) {
            this._collectNode(quad.subject, 'Subject', nodes, credentials);
            this._collectNode(quad.object, 'Object', nodes, credentials);
            this._collectRelationship(
              quad.subject,
              quad.object,
              quad.predicate,
              relationships,
              credentials,
            );

            if (nodes.size + relationships.size >= limit) {
              break;
            }
          }

          return new QueryResult(
            nodes,
            relationships,
            [],
            nodes.size + relationships.size >= limit,
          );
        },
      )
      .with(
        LimitConfigCollectionType.tableData,
        async (): Promise<QueryResult> => {
          const bindingsStream: BindingsStream = await myEngine.queryBindings(
            queryWithArguments,
            {
              sources: [
                {
                  type: 'sparql',
                  value: url.toString(),
                },
              ],
            },
          );

          const resultData: SMap<string, unknown>[] = [];
          const recordedColumnNames: SSet<string> = new SSet<string>();
          for await (const row of bindingsStream) {
            const resultRow: SMap<string, unknown> = new SMap<
              string,
              unknown
            >();
            for (const binding of row) {
              const variable: Variable = binding[0];
              const term: Term = binding[1];
              resultRow.set(variable.value, term.value);
              recordedColumnNames.add(variable.value);
            }
            resultData.push(resultRow);
            if (resultData.length >= limit) {
              break;
            }
          }

          // Set missing columns values to null
          for (const resultDataRow of resultData) {
            for (const columnName of recordedColumnNames) {
              if (resultDataRow.get(columnName) == null) {
                resultDataRow.set(columnName, null);
              }
            }
          }

          return new QueryResult(
            new SMap(),
            new SMap(),
            resultData,
            resultData.length >= limit,
          );
        },
      )
      .exhaustive();
  }

  protected async _runGenericSparqlQuery(
    credentials: Credentials,
    query: string,
  ): Promise<BindingsStream> {
    const url: URL = this._assertConnectionUrl(credentials);

    const myEngine: QueryEngine = this._getOrCreateSharedQueryEngine();
    return await myEngine.queryBindings(query, {
      sources: [
        {
          type: 'sparql',
          value: url.toString(),
        },
      ],
    });
  }

  protected _collectNode(
    quadElement: Term,
    key: 'Subject' | 'Object' | null,
    nodes: SMap<string, Node>,
    credentials: Credentials,
  ): void {
    const nativeId: string = toNT(quadElement);
    const existingSubjectNode: Node = nodes.get(nativeId) ?? {
      labels: [quadElement.termType],
      keys: new SSet([]),
      nativeId: nativeId,
      properties: this._collectProperties(quadElement),
      source: credentials,
    };
    this._postProcessRule?.(existingSubjectNode);
    nodes.set(nativeId, existingSubjectNode);
    if (key != null) {
      existingSubjectNode.keys.add(key);
    }
  }

  private _getOrCreateSharedQueryEngine(): QueryEngine {
    this._queryEngine ??= new QueryEngine();
    return this._queryEngine;
  }

  private async _loadRelationshipTypes(
    credentials: Credentials,
  ): Promise<EdgeStats[]> {
    const result: BindingsStream = await this._runGenericSparqlQuery(
      credentials,
      `SELECT DISTINCT ?p
WHERE {
  ?s ?p ?o .
}
ORDER BY ?p`,
    );

    const relationshipTypes: EdgeStats[] = [];

    for await (const bindings of result) {
      const value: string | null = bindings.get('p')?.value ?? null;
      if (value != null) {
        relationshipTypes.push({
          relType: value,
          exploreQuery: `CONSTRUCT {
  ?s ?p ?o .
}
WHERE {
  VALUES ?p {
    <${value}>
  }
  ?s ?p ?o .
}
LIMIT ${LimitConfig.maximalPreviewElements}`,
        });
      }
    }

    return relationshipTypes;
  }

  private async _loadRelationshipsCount(
    credentials: Credentials,
  ): Promise<number> {
    const result: BindingsStream = await this._runGenericSparqlQuery(
      credentials,
      `
SELECT (COUNT(*) AS ?count)
WHERE {
  ?s ?p ?o .
}`,
    );

    const bindings: Bindings[] = await result.toArray();
    if (bindings.length !== 1) {
      return 0;
    }

    const count: number = parseInt(bindings[0].get('count')?.value ?? '');
    return isNaN(count) ? 0 : count;
  }

  private _assertConnectionUrl(credentials: Credentials): URL {
    if (credentials.connectionUrl == null) {
      throw new Error('Connection URL is empty.');
    }
    const url: URL = new URL(credentials.connectionUrl);
    return url;
  }

  private _possibleLabels(): SparqlLabel[] {
    return ['NamedNode', 'BlankNode', 'Literal'];
  }

  private _collectRelationship(
    subject: Quad_Subject,
    object: Quad_Object,
    quadElement: Quad_Predicate,
    relationships: SMap<string, Edge>,
    credentials: Credentials,
  ): void {
    const fakeNativeId: string = [
      this._encodeBase64(toNT(subject)),
      this._encodeBase64(toNT(quadElement)),
      this._encodeBase64(toNT(object)),
    ].join(':');
    const existingPredicateNode: Edge | null =
      relationships.get(fakeNativeId) ?? null;
    if (existingPredicateNode == null) {
      relationships.set(fakeNativeId, {
        keys: new SSet(['Predicate']),
        nativeId: fakeNativeId,
        properties: this._collectProperties(quadElement),
        source: credentials,
        startNodeId: toNT(subject),
        endNodeId: toNT(object),
        type: quadElement.value,
      });
    } else {
      existingPredicateNode.keys.add('Predicate');
    }
  }

  private _collectProperties(element: Term): Record<string, unknown> {
    const result: Record<string, unknown> = {
      termType: element.termType,
      value: element.value,
      sparql: toNT(element),
      ...match(element)
        .returnType<Record<string, unknown>>()
        .with(
          { termType: 'Literal' },
          (literal: Literal): Record<string, unknown> => ({
            language: literal.language,
            direction: literal.direction,
            dataType: literal.datatype.value,
          }),
        )
        .with({ termType: 'NamedNode' }, (): Record<string, unknown> => ({}))
        .with({ termType: 'Quad' }, (): Record<string, unknown> => ({}))
        .with({ termType: 'BlankNode' }, (): Record<string, unknown> => ({}))
        .with({ termType: 'Variable' }, (): Record<string, unknown> => ({}))
        .with({ termType: 'DefaultGraph' }, (): Record<string, unknown> => ({}))
        .exhaustive(),
    };

    return result;
  }

  private _applyParametersToQuery(
    query: string,
    queryArguments: QueryArgument[],
  ): string {
    let result: string = query;
    for (const argument of queryArguments) {
      const argumentName: string = argument.identifier;
      const argumentValue: unknown = argument.value;
      const dataType: QueryArgumentDataType = argument.dataType;
      const stringValue: string = match(dataType)
        .with(QueryArgumentDataType.sparqlUri, (): string =>
          this._serializeSparqlUri(argumentValue, argumentName),
        )
        .with(QueryArgumentDataType.urlPathSegment, (): string => {
          if (typeof argumentValue !== 'string') {
            throw new Error(
              `UrlPathSegment parameter "${argumentName}" must be a string.`,
            );
          }
          return encodeURIComponent(argumentValue);
        })
        .with(QueryArgumentDataType.number, (): string =>
          JSON.stringify(Number(argumentValue)),
        )
        .with(QueryArgumentDataType.json, (): string =>
          JSON.stringify(
            typeof argumentValue === 'string'
              ? JSON.parse(argumentValue)
              : argumentValue,
          ),
        )
        .with(
          QueryArgumentDataType.string,
          QueryArgumentDataType.startDateTime,
          QueryArgumentDataType.endDateTime,
          (): string => JSON.stringify(argumentValue),
        )
        .exhaustive();
      result = result.replaceAll(`$${argumentName}`, (): string => stringValue);
    }
    return result;
  }

  private _serializeSparqlUri(value: unknown, identifier: string): string {
    if (typeof value !== 'string') {
      throw new Error(`SparqlUri parameter "${identifier}" must be a string.`);
    }
    const uri: string =
      value.startsWith('<') && value.endsWith('>') ? value.slice(1, -1) : value;

    const error: Error | null =
      validateIri(uri, IriValidationStrategy.Strict) ?? null;
    if (error != null) {
      throw new Error(
        `SparqlUri parameter "${identifier}" must be a valid IRI.`,
        { cause: error },
      );
    }
    return `<${uri}>`;
  }

  private _encodeBase64(input: string): string {
    return Buffer.from(input, 'utf8').toString('base64');
  }

  private _decodeBase64(input: string): string {
    return Buffer.from(input, 'base64').toString('utf8');
  }

  private _getExploreQueryForLabel(label: SparqlLabel): string {
    return match(label)
      .with(
        'Literal',
        (): string => `CONSTRUCT {
  ?s ?p ?o .
}
WHERE {
  ?s ?p ?o .
  FILTER(isLiteral(?o))
}
LIMIT ${LimitConfig.maximalPreviewElements.toString()}`,
      )
      .with(
        'NamedNode',
        (): string => `CONSTRUCT {
  ?s ?p ?o .
}
WHERE {
  ?s ?p ?o .
  FILTER(isIRI(?s) || isIRI(?o))
}
LIMIT ${LimitConfig.maximalPreviewElements.toString()}`,
      )
      .with(
        'BlankNode',
        (): string => `CONSTRUCT {
  ?s ?p ?o .
}
WHERE {
  ?s ?p ?o .
  FILTER(isBlank(?s) || isBlank(?o))
}
LIMIT ${LimitConfig.maximalPreviewElements.toString()}`,
      )
      .exhaustive();
  }
}
