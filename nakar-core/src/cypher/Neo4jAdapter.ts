import { match, P } from 'ts-pattern';
import { isInt, isNode, isPath, isRelationship } from 'neo4j-driver-core';
import type { Node, Relationship } from 'neo4j-driver-core';
import { SMap } from '../map/Map';
import { SSet } from '../set/Set';
import type {
  DatabaseSearchCapabilities,
  ExpansionPreview,
  ExpansionPreviewEntry,
} from '../database/DatabaseSearch';
import type { EdgeData } from '../graph/EdgeData';
import type { NodeData } from '../graph/NodeData';
import type { PropertyValue } from '../graph/PropertyValue';
import type { QueryResult } from '../database/QueryResult';
import type { CypherRow } from '../database/GraphSourceDelegate';
import type { GraphRequest } from '../database/GraphRequest';
import { InvalidDataError } from '../error/InvalidDataError';
import {
  DatabaseAdapter,
  graphLimit,
  previewLimit,
} from '../database/DatabaseAdapter';

export interface CypherQuery {
  text: string;
  parameters: Readonly<Record<string, unknown>>;
  table?: boolean;
  limit?: number;
}

export class Neo4jAdapter extends DatabaseAdapter {
  public override async execute(request: GraphRequest): Promise<QueryResult> {
    return await this._executeQuery(this._query(request));
  }

  public override async getSearchCapabilities(): Promise<DatabaseSearchCapabilities> {
    const { table }: QueryResult = await this._executeQuery({
      text: 'SHOW INDEXES',
      parameters: {},
      table: true,
    });
    const exact: SMap<string, SSet<string>> = new SMap<string, SSet<string>>();
    const fuzzy: SMap<string, SSet<string>> = new SMap<string, SSet<string>>();
    for (const row of table) {
      if (row['state'] !== 'ONLINE' || row['entityType'] !== 'NODE') {
        continue;
      }
      const index: SMap<string, SSet<string>> | null =
        row['type'] === 'RANGE' ? exact : row['type'] === 'TEXT' ? fuzzy : null;
      const labels: PropertyValue = row['labelsOrTypes'];
      const properties: PropertyValue = row['properties'];
      if (
        index === null ||
        !Array.isArray(labels) ||
        !Array.isArray(properties)
      ) {
        continue;
      }
      const fields: string[] = properties.filter(
        (property: PropertyValue): property is string =>
          typeof property === 'string',
      );
      for (const label of labels) {
        if (typeof label === 'string') {
          const existing: SSet<string> = index.get(label) ?? new SSet<string>();
          index.set(label, existing.byMerging(new SSet<string>(fields)));
        }
      }
    }
    const toRecord = (
      index: SMap<string, SSet<string>>,
    ): Record<string, string[]> =>
      Object.fromEntries(
        [...index].map(
          ([label, fields]: [string, SSet<string>]): [string, string[]] => [
            label,
            fields.toArray(),
          ],
        ),
      );
    return {
      canExactMatchNativeId: true,
      canExactMatchLabel: false,
      exactMatchNodeProperties: toRecord(exact),
      fuzzyMatchNodeProperties: toRecord(fuzzy),
      special: [],
    };
  }

  public override async search(term: string): Promise<NodeData[]> {
    const searchTerm: string = term.trim();
    if (searchTerm === '') {
      return [];
    }
    const capabilities: DatabaseSearchCapabilities =
      await this.getSearchCapabilities();
    const clauses: string[] = [
      `MATCH (n) WHERE elementId(n) = $searchTerm RETURN n LIMIT ${previewLimit}`,
    ];
    const quote = (identifier: string): string =>
      '`' + identifier.replaceAll('\\', '\\u005c').replaceAll('`', '``') + '`';
    const append = (
      properties: Record<string, string[]>,
      operator: '=' | 'CONTAINS',
    ): void => {
      for (const [label, keys] of Object.entries(properties)) {
        for (const key of keys) {
          clauses.push(
            `MATCH (n:${quote(label)}) WHERE n.${quote(key)} ${operator} $searchTerm RETURN n LIMIT ${previewLimit}`,
          );
        }
      }
    };
    append(capabilities.exactMatchNodeProperties, '=');
    append(capabilities.fuzzyMatchNodeProperties, 'CONTAINS');
    const result: QueryResult = await this._executeQuery({
      text: clauses.join('\nUNION ALL\n'),
      parameters: { searchTerm },
      limit: previewLimit,
    });
    return result.nodes;
  }

  public override async expandNodePreview(
    nativeIds: readonly string[],
  ): Promise<ExpansionPreview> {
    if (nativeIds.length === 0) {
      return { labels: [], relationships: [] };
    }
    const parameters: Readonly<Record<string, unknown>> = {
      nodeIds: nativeIds,
    };
    const [labels, relationships]: [QueryResult, QueryResult] =
      await Promise.all([
        this._executeQuery({
          text: `MATCH (a)-[]-(b)
WHERE elementId(a) IN $nodeIds AND a <> b
UNWIND labels(b) AS id
RETURN id, count(*) AS count ORDER BY count DESC, id ASC`,
          parameters,
          table: true,
        }),
        this._executeQuery({
          text: `MATCH (a)-[r]-(b)
WHERE elementId(a) IN $nodeIds AND a <> b
RETURN type(r) AS id, count(*) AS count ORDER BY count DESC, id ASC`,
          parameters,
          table: true,
        }),
      ]);
    const entries = (result: QueryResult): ExpansionPreviewEntry[] =>
      result.table.flatMap(
        (row: Record<string, PropertyValue>): ExpansionPreviewEntry[] => {
          const id: PropertyValue = row['id'];
          const value: PropertyValue = row['count'];
          const count: number =
            typeof value === 'string' || typeof value === 'number'
              ? Number(value)
              : 0;
          return typeof id === 'string' &&
            Number.isSafeInteger(count) &&
            count > 0
            ? [{ id, title: id, count }]
            : [];
        },
      );
    return { labels: entries(labels), relationships: entries(relationships) };
  }

  protected async _executeQuery(query: CypherQuery): Promise<QueryResult> {
    const rows: AsyncIterable<CypherRow> = await this._queries.executeCypher(
      this._source.id,
      query.text,
      query.parameters,
    );
    const limit: number = query.limit ?? graphLimit;
    const table: Record<string, PropertyValue>[] = [];
    const nodes: SMap<string, NodeData> = new SMap<string, NodeData>();
    const edges: SMap<string, EdgeData> = new SMap<string, EdgeData>();
    for await (const row of rows) {
      if (query.table === true) {
        table.push(this._properties(row, true));
      } else {
        for (const [name, value] of Object.entries(row)) {
          this._collect(value, name, nodes, edges, limit);
          if (nodes.size + edges.size >= limit) {
            break;
          }
        }
      }
      if (nodes.size + edges.size + table.length >= limit) {
        return {
          nodes: nodes.toValueArray(),
          edges: edges.toValueArray(),
          table,
          limitReached: true,
        };
      }
    }
    return {
      nodes: nodes.toValueArray(),
      edges: edges.toValueArray(),
      table,
      limitReached: false,
    };
  }

  private _query(request: GraphRequest): CypherQuery {
    if (request.type === 'query') {
      if (request.query.query === null) {
        throw new InvalidDataError('The query is missing.');
      }
      return {
        text: request.query.query,
        parameters: request.arguments,
        table: request.query.isTableQuery,
      };
    }
    const nodeIds: string[] = request.nativeIds;
    return match(request)
      .returnType<CypherQuery>()
      .with({ type: 'node' }, (): CypherQuery => {
        if (nodeIds.length !== 1) {
          throw new InvalidDataError('A single native node ID is required.');
        }
        return {
          text: 'MATCH (n) WHERE elementId(n) = $id RETURN n LIMIT 1',
          parameters: { id: nodeIds[0] },
        };
      })
      .with({ type: 'relationships' }, (): CypherQuery => {
        return {
          text: 'MATCH ()-[r]->() WHERE elementId(r) IN $relationshipIds RETURN r',
          parameters: { relationshipIds: nodeIds },
        };
      })
      .with({ type: 'connect' }, (): CypherQuery => {
        return {
          text: `MATCH (a)-[r]->(b) WHERE elementId(a) IN $nodeIds AND elementId(b) IN $nodeIds RETURN DISTINCT r LIMIT ${graphLimit}`,
          parameters: { nodeIds },
        };
      })
      .with({ type: 'shortestPath' }, (): CypherQuery => {
        return {
          text: 'MATCH (a), (b) WHERE elementId(a) IN $nodeIds AND elementId(b) IN $nodeIds AND a <> b MATCH p = allShortestPaths((a)-[*]-(b)) RETURN p',
          parameters: { nodeIds },
        };
      })
      .with(
        { type: 'expand' },
        (operation: Extract<GraphRequest, { type: 'expand' }>): CypherQuery => {
          if (operation.cluster) {
            return {
              text: 'MATCH (n) WHERE elementId(n) IN $nodeIds OPTIONAL MATCH (n)-[r]-(neighbor) WHERE elementId(neighbor) IN $neighbors RETURN n, r',
              parameters: { nodeIds, neighbors: operation.neighborIds },
            };
          }
          if (operation.limit !== null) {
            return {
              text: `MATCH (a)-[r]-(b) WHERE elementId(a) IN $nodeIds
AND (type(r) IN $relationships OR ANY(label IN labels(b) WHERE label IN $labels))
RETURN r, b LIMIT ${graphLimit}`,
              parameters: { nodeIds, ...operation.limit },
            };
          }
          return {
            text: `MATCH (a)-[r]-(b) WHERE elementId(a) IN $nodeIds RETURN r, b LIMIT ${previewLimit}`,
            parameters: { nodeIds },
            limit: previewLimit,
          };
        },
      )
      .exhaustive((): never => {
        throw new InvalidDataError('Unsupported Cypher request.');
      });
  }

  private _collect(
    value: unknown,
    name: string | undefined,
    nodes: SMap<string, NodeData>,
    edges: SMap<string, EdgeData>,
    limit: number,
  ): void {
    if (isNode(value)) {
      this._addNode(value, name, nodes);
    } else if (isRelationship(value)) {
      this._addEdge(value, name, edges);
    } else if (isPath(value)) {
      this._addNode(value.start, undefined, nodes);
      for (const segment of value.segments) {
        this._addNode(segment.end, undefined, nodes);
        this._addEdge(segment.relationship, undefined, edges);
        if (nodes.size + edges.size >= limit) {
          break;
        }
      }
    } else if (Array.isArray(value)) {
      for (const item of value) {
        this._collect(item, name, nodes, edges, limit);
        if (nodes.size + edges.size >= limit) {
          break;
        }
      }
    }
  }

  private _addNode(
    value: Node,
    name: string | undefined,
    nodes: SMap<string, NodeData>,
  ): void {
    const existing: NodeData | undefined = nodes.get(value.elementId);
    if (existing === undefined) {
      nodes.set(
        value.elementId,
        this._node(
          value.elementId,
          [...value.labels],
          this._properties(value.properties),
          name,
        ),
      );
    } else if (name !== undefined && !existing.namesInQuery.includes(name)) {
      existing.namesInQuery.push(name);
    }
  }

  private _addEdge(
    value: Relationship,
    name: string | undefined,
    edges: SMap<string, EdgeData>,
  ): void {
    const existing: EdgeData | undefined = edges.get(value.elementId);
    if (existing === undefined) {
      edges.set(
        value.elementId,
        this._edge(
          value.elementId,
          value.type,
          value.startNodeElementId,
          value.endNodeElementId,
          this._properties(value.properties),
          name,
        ),
      );
    } else if (name !== undefined && !existing.namesInQuery.includes(name)) {
      existing.namesInQuery.push(name);
    }
  }

  private _properties(
    record: Readonly<Record<string, unknown>>,
    integersAsText: boolean = false,
  ): Record<string, PropertyValue> {
    return Object.fromEntries(
      Object.entries(record).map(
        ([key, value]: [string, unknown]): [string, PropertyValue] => [
          key,
          this._value(value, integersAsText),
        ],
      ),
    );
  }

  private _value(value: unknown, integersAsText: boolean): PropertyValue {
    if (isInt(value)) {
      return integersAsText || !value.inSafeRange()
        ? value.toString()
        : value.toNumber();
    }
    return match(value)
      .returnType<PropertyValue>()
      .with(
        P.boolean,
        P.string,
        (entry: boolean | string): PropertyValue => entry,
      )
      .with(P.number, (entry: number): PropertyValue =>
        Number.isFinite(entry) ? entry : null,
      )
      .with(P.bigint, (entry: bigint): PropertyValue => entry.toString())
      .with(P.instanceOf(Date), (entry: Date): PropertyValue => entry.toJSON())
      .with(P.array(P.unknown), (entries: unknown[]): PropertyValue =>
        entries.map((entry: unknown): PropertyValue =>
          this._value(entry, integersAsText),
        ),
      )
      .with(
        P.when(
          (entry: unknown): entry is object =>
            typeof entry === 'object' && entry !== null,
        ),
        (entry: object): PropertyValue =>
          this._properties(
            Object.fromEntries(Object.entries(entry)),
            integersAsText,
          ),
      )
      .otherwise((): null => null);
  }
}
