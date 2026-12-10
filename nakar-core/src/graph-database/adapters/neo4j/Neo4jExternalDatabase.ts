import { match } from 'ts-pattern';
import type {
  Driver,
  Record as Neo4jRecord,
  RecordShape,
  Session,
} from 'neo4j-driver';
import neo4j, { auth, driver as createDriver } from 'neo4j-driver';
import type { SessionConfig } from 'neo4j-driver-core/types/driver';
import { SSet } from 'nakar-core/set';
import { SMap } from 'nakar-core/map';
import type { GraphDatabaseAdapter } from '../../GraphDatabaseAdapter';
import type { Credentials } from '../../data/Credentials';
import { DatabaseType } from '../../data/DatabaseType';
import type { QueryResult } from '../../data/QueryResult';
import type { SearchCapabilities } from '../../data/SearchCapabilities';
import type { Node } from '../../data/Node';
import { LimitConfig } from '../../data/LimitConfig';
import { Neo4jGraphElementsFactory } from './Neo4jGraphElementsFactory';
import { ExpandNodePreviewResultEntry } from '../../data/ExpandNodePreviewResultEntry';
import { ExpandNodePreviewResult } from '../../data/ExpandNodePreviewResult';
import type { Stats } from '../../data/Stats';
import type { EdgeStats } from '../../data/EdgeStats';
import type { LabelStats } from '../../data/LabelStats';
import { createHash, randomBytes } from 'crypto';
import { LimitConfigType } from '../../data/LimitConfigType';
import { LimitConfigCollectionType } from '../../data/LimitConfigCollectionType';
import { QueryArgument } from '../../data/QueryArgument';
import { QueryArgumentDataType } from '../../data/QueryArgumentDataType';

export class Neo4jExternalDatabase implements GraphDatabaseAdapter {
  private readonly _driverPool: SMap<string, Driver>;
  private readonly _passwordHashSalt: string;

  public constructor() {
    this._driverPool = new SMap<string, Driver>();
    this._passwordHashSalt = randomBytes(16).toString('hex');
  }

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

  public async shutdown(): Promise<void> {
    const errors: unknown[] = [];
    for (const driver of this._driverPool.toValueArray()) {
      try {
        await driver.close();
      } catch (error) {
        errors.push(error);
      }
    }
    this._driverPool.clear();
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

  public async getSearchCapabilities(
    credentials: Credentials,
  ): Promise<SearchCapabilities> {
    return await this._getSearchCapabilities(credentials);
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

  protected async _executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
  ): Promise<QueryResult> {
    if (
      credentials.databaseType !== DatabaseType.neo4j &&
      credentials.databaseType !== DatabaseType.ramen
    ) {
      throw new Error('Neo4j or Ramen credentials are required.');
    }

    const argsForQuery: Record<string, unknown> =
      this._createQueryArguments(queryArguments);

    const driver: Driver = this._getDriver(credentials);

    const sessionConfig: SessionConfig = {
      defaultAccessMode: neo4j.session.READ,
      database: credentials.database ?? undefined,
    };
    const session: Session = driver.session(sessionConfig);

    try {
      const factory: Neo4jGraphElementsFactory = new Neo4jGraphElementsFactory(
        limitConfig,
      );
      await new Promise<void>(
        (resolve: () => void, reject: (error: Error) => void): void => {
          session
            .run<RecordShape<string, unknown>>(query, argsForQuery, {
              timeout: 2 * 60000,
            })
            .subscribe({
              onNext: (
                record: Neo4jRecord<RecordShape<string, unknown>>,
              ): void => {
                if (factory.limitReached) {
                  /* discard result. */
                } else {
                  factory.collectRecord(record, credentials);
                }
              },
              onCompleted: resolve,
              onError: reject,
            });
        },
      );

      return factory.getResult();
    } finally {
      try {
        await session.close();
      } catch {
        // Preserve the query outcome if session cleanup fails.
      }
    }
  }

  protected async _loadConnectingRelationships(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    return await this._executeQuery(
      credentials,
      `MATCH (a)-[additionalRelationship]->(b) WHERE elementId(a) IN $existingNodeIds AND elementId(b) IN $existingNodeIds RETURN DISTINCT additionalRelationship LIMIT ${LimitConfig.maximalElements.toString()};`,
      [
        new QueryArgument({
          identifier: 'existingNodeIds',
          value: nodeIds.toArray(),
          dataType: QueryArgumentDataType.json,
        }),
      ],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );
  }

  protected async _expandNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    limit: {
      relationships: SSet<string>;
      labels: SSet<string>;
    } | null,
  ): Promise<QueryResult> {
    if (limit) {
      return await this._executeQuery(
        credentials,
        `MATCH (a)-[additionalRelationship]-(b)
        WHERE elementId(a) IN $nodeIds
        AND (type(additionalRelationship) in $relationships OR ANY(label IN labels(b) WHERE label IN $labels))
        RETURN additionalRelationship, b
        LIMIT ${LimitConfig.maximalElements.toString()};`,
        [
          new QueryArgument({
            identifier: 'nodeIds',
            value: nodeIds.toArray(),
            dataType: QueryArgumentDataType.json,
          }),
          new QueryArgument({
            identifier: 'relationships',
            value: limit.relationships.toArray(),
            dataType: QueryArgumentDataType.json,
          }),
          new QueryArgument({
            identifier: 'labels',
            value: limit.labels.toArray(),
            dataType: QueryArgumentDataType.json,
          }),
        ],
        new LimitConfig(
          LimitConfigType.default,
          LimitConfigCollectionType.graphElements,
        ),
      );
    } else {
      return await this._executeQuery(
        credentials,
        `MATCH (a)-[additionalRelationship]-(b) WHERE elementId(a) IN $nodeIds RETURN additionalRelationship, b LIMIT ${LimitConfig.maximalPreviewElements.toString()};`,
        [
          new QueryArgument({
            identifier: 'nodeIds',
            value: nodeIds.toArray(),
            dataType: QueryArgumentDataType.json,
          }),
        ],
        new LimitConfig(
          LimitConfigType.preview,
          LimitConfigCollectionType.graphElements,
        ),
      );
    }
  }

  protected async _expandNodePreview(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<ExpandNodePreviewResult> {
    const [relationships, labels]: [QueryResult, QueryResult] =
      await Promise.all([
        this._executeQuery(
          credentials,
          `MATCH (a)-[neighbor]-(b)
WHERE elementId(a) IN $nodeIds AND a <> b
RETURN type(neighbor) AS rtype, count(*) AS rcount
ORDER BY rcount DESC, rtype ASC`,
          [
            new QueryArgument({
              identifier: 'nodeIds',
              value: nodeIds.toArray(),
              dataType: QueryArgumentDataType.json,
            }),
          ],
          new LimitConfig(
            LimitConfigType.default,
            LimitConfigCollectionType.tableData,
          ),
        ),
        this._executeQuery(
          credentials,
          `MATCH (a)-[]-(b)
WHERE elementId(a) IN $nodeIds AND a <> b
UNWIND labels(b) as label
RETURN label, count(*) AS lcount
ORDER BY lcount DESC, label ASC`,
          [
            new QueryArgument({
              identifier: 'nodeIds',
              value: nodeIds.toArray(),
              dataType: QueryArgumentDataType.json,
            }),
          ],
          new LimitConfig(
            LimitConfigType.default,
            LimitConfigCollectionType.tableData,
          ),
        ),
      ]);
    const expandNodePreviewRelationshipEntries: ExpandNodePreviewResultEntry[] =
      relationships.tableData.map(
        (entry: SMap<string, unknown>): ExpandNodePreviewResultEntry =>
          new ExpandNodePreviewResultEntry({
            identificator: String(entry.get('rtype')),
            title: String(entry.get('rtype')),
            count: Number(entry.get('rcount')),
          }),
      );
    const expandNodePreviewLabelEntries: ExpandNodePreviewResultEntry[] =
      labels.tableData.map(
        (entry: SMap<string, unknown>): ExpandNodePreviewResultEntry =>
          new ExpandNodePreviewResultEntry({
            identificator: String(entry.get('label')),
            title: String(entry.get('label')),
            count: Number(entry.get('lcount')),
          }),
      );

    return new ExpandNodePreviewResult(
      expandNodePreviewLabelEntries,
      expandNodePreviewRelationshipEntries,
    );
  }

  protected async _testConnection(credentials: Credentials): Promise<void> {
    await this._executeQuery(
      credentials,
      'MATCH (n) RETURN elementId(n) LIMIT 1;',
      [],
      new LimitConfig(
        LimitConfigType.preview,
        LimitConfigCollectionType.tableData,
      ),
    );
  }

  protected async _getStats(credentials: Credentials): Promise<Stats> {
    return await this._fetchDbStats(credentials);
  }

  protected async _getSearchCapabilities(
    credentials: Credentials,
  ): Promise<SearchCapabilities> {
    const result: QueryResult = await this._executeQuery(
      credentials,
      'SHOW INDEXES',
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.tableData,
      ),
    );

    const exactMatchNodeProperties: SMap<string, SSet<string>> = new SMap<
      string,
      SSet<string>
    >();
    const fuzzyMatchNodeProperties: SMap<string, SSet<string>> = new SMap<
      string,
      SSet<string>
    >();

    for (const line of result.tableData) {
      if (line.get('state') !== 'ONLINE') {
        continue;
      }
      if (line.get('type') === 'RANGE' && line.get('entityType') === 'NODE') {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const labelsOrTypes: string[] = line.get('labelsOrTypes') as string[];
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const properties: string[] = line.get('properties') as string[];
        for (const labelOrType of labelsOrTypes) {
          exactMatchNodeProperties.set(
            labelOrType,
            (
              exactMatchNodeProperties.get(labelOrType) ?? new SSet<string>()
            ).byMerging(new SSet<string>(properties)),
          );
        }
      } else if (
        line.get('type') === 'TEXT' &&
        line.get('entityType') === 'NODE'
      ) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const labelsOrTypes: string[] = line.get('labelsOrTypes') as string[];
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const properties: string[] = line.get('properties') as string[];
        for (const labelOrType of labelsOrTypes) {
          fuzzyMatchNodeProperties.set(
            labelOrType,
            (
              fuzzyMatchNodeProperties.get(labelOrType) ?? new SSet<string>()
            ).byMerging(new SSet<string>(properties)),
          );
        }
      }
    }

    return {
      canExactMatchNativeId: true,
      canExactMatchLabel: false,
      exactMatchNodeProperties: exactMatchNodeProperties,
      fuzzyMatchNodeProperties: fuzzyMatchNodeProperties,
      special: new SSet<string>(),
    };
  }

  protected async _search(
    credentials: Credentials,
    searchTerm: string,
  ): Promise<Node[]> {
    const searchCapabilities: SearchCapabilities =
      await this._getSearchCapabilities(credentials);

    const queries: string[] = [];
    const data: QueryArgument[] = [
      new QueryArgument({
        identifier: 'searchTerm',
        value: searchTerm,
        dataType: QueryArgumentDataType.string,
      }),
    ];
    const limit: LimitConfig = new LimitConfig(
      LimitConfigType.preview,
      LimitConfigCollectionType.graphElements,
    );

    queries.push(
      `MATCH (n) WHERE elementId(n) = $searchTerm\nRETURN n\nLIMIT ${limit.getLimit()}`,
    );
    for (const exactMatchLabelAndProperty of searchCapabilities.exactMatchNodeProperties) {
      const label: string = exactMatchLabelAndProperty[0];
      const properties: SSet<string> = exactMatchLabelAndProperty[1];
      for (const property of properties) {
        queries.push(
          `MATCH (n: \`${label}\`) WHERE n.\`${property}\` = $searchTerm\nRETURN n\nLIMIT ${limit.getLimit()}`,
        );
      }
    }
    for (const fuzzyMatchLabelAndProperty of searchCapabilities.fuzzyMatchNodeProperties) {
      const label: string = fuzzyMatchLabelAndProperty[0];
      const properties: SSet<string> = fuzzyMatchLabelAndProperty[1];
      for (const property of properties) {
        queries.push(
          `MATCH (n: \`${label}\`) WHERE n.\`${property}\` CONTAINS $searchTerm\nRETURN n\nLIMIT ${limit.getLimit()}`,
        );
      }
    }

    const query: string = queries.join('\nUNION ALL\n');

    const result: QueryResult = await this._executeQuery(
      credentials,
      query,
      data,
      limit,
    );

    return result.nodes.toValueArray();
  }

  protected async _findNodeByNativeId(
    credentials: Credentials,
    nativeNodeId: string,
  ): Promise<QueryResult> {
    return await this._executeQuery(
      credentials,
      'MATCH (n) WHERE elementId(n) = $id RETURN n LIMIT 1;',
      [
        new QueryArgument({
          identifier: 'id',
          value: nativeNodeId,
          dataType: QueryArgumentDataType.string,
        }),
      ],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );
  }

  protected async _expandClusterNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
  ): Promise<QueryResult> {
    return await this._executeQuery(
      credentials,
      'MATCH (n) WHERE elementId(n) IN $nodeIds OPTIONAL MATCH (n)-[r]-(neighbor) WHERE elementId(neighbor) in $neighbors RETURN n, r',
      [
        new QueryArgument({
          identifier: 'nodeIds',
          value: nodeIds.toArray(),
          dataType: QueryArgumentDataType.json,
        }),
        new QueryArgument({
          identifier: 'neighbors',
          value: neighbors.toArray(),
          dataType: QueryArgumentDataType.json,
        }),
      ],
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
    return await this._executeQuery(
      credentials,
      'MATCH (a)-[r]-(b) WHERE elementId(r) IN $relationshipIds RETURN r',
      [
        new QueryArgument({
          identifier: 'relationshipIds',
          value: relationshipIds,
          dataType: QueryArgumentDataType.json,
        }),
      ],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );
  }

  protected async _findShortestPath(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    return await this._executeQuery(
      credentials,
      'MATCH (a), (b) WHERE elementId(a) IN $nodeIds AND elementId(b) IN $nodeIds AND a <> b MATCH p = allShortestPaths((a)-[*]-(b)) RETURN p',
      [
        new QueryArgument({
          identifier: 'nodeIds',
          value: nodeIds.toArray(),
          dataType: QueryArgumentDataType.json,
        }),
      ],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.graphElements,
      ),
    );
  }

  private _createQueryArguments(
    queryArguments: QueryArgument[],
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const argument of queryArguments) {
      const identifier: string = argument.identifier;
      const value: unknown = argument.value;
      result[identifier] = match(argument.dataType)
        .with(QueryArgumentDataType.number, (): number => Number(value))
        .with(QueryArgumentDataType.json, (): unknown =>
          typeof value === 'string' ? JSON.parse(value) : value,
        )
        .with(
          QueryArgumentDataType.string,
          QueryArgumentDataType.sparqlUri,
          QueryArgumentDataType.urlPathSegment,
          QueryArgumentDataType.startDateTime,
          QueryArgumentDataType.endDateTime,
          (): unknown => value,
        )
        .exhaustive();
    }
    return result;
  }

  private _hashPassword(password: string | null): string {
    return createHash('sha256')
      .update(this._passwordHashSalt)
      .update(password ?? '')
      .digest('hex');
  }

  private _getDriver(
    credentials: Extract<
      Credentials,
      { databaseType: DatabaseType.neo4j | DatabaseType.ramen }
    >,
  ): Driver {
    const key: string = `${credentials.connectionUrl}::${credentials.username ?? 'default'}::${this._hashPassword(credentials.password)}`;
    let driver: Driver | undefined = this._driverPool.get(key);
    if (driver == null) {
      driver = createDriver(
        credentials.connectionUrl ?? '',
        auth.basic(credentials.username ?? '', credentials.password ?? ''),
      );
      this._driverPool.set(key, driver);
    }
    return driver;
  }

  private async _getLabels(credentials: Credentials): Promise<SSet<string>> {
    const labelsResult: QueryResult = await this._executeQuery(
      credentials,
      'CALL db.labels() YIELD label RETURN label ORDER BY label ASC',
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.tableData,
      ),
    );
    const labels: SSet<string> = new SSet<string>(
      labelsResult.tableData.map((line: SMap<string, unknown>): string =>
        String(line.get('label')),
      ),
    );
    return labels;
  }

  private async _getRelationshipTypes(
    credentials: Credentials,
  ): Promise<SSet<string>> {
    const relTypesResult: QueryResult = await this._executeQuery(
      credentials,
      'CALL db.relationshipTypes() YIELD relationshipType RETURN relationshipType ORDER BY relationshipType ASC',
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.tableData,
      ),
    );
    const relTypes: SSet<string> = new SSet<string>(
      relTypesResult.tableData.map((line: SMap<string, unknown>): string =>
        String(line.get('relationshipType')),
      ),
    );
    return relTypes;
  }

  private async _fetchDbStats(credentials: Credentials): Promise<Stats> {
    const labels: SSet<string> = await this._getLabels(credentials);
    const relTypes: SSet<string> =
      await this._getRelationshipTypes(credentials);
    const stats: Stats = {
      labelCount: labels.size,
      labels: labels.toArrayBy((label: string): LabelStats => ({
        label: label,
        exploreQuery: this._exploreQueryOfLabel(label),
      })),
      relTypeCount: relTypes.size,
      rels: relTypes.toArrayBy((relType: string): EdgeStats => ({
        relType: relType,
        exploreQuery: this._exploreQueryOfRelationshipType(relType),
      })),
      nodeCount: await this._getNodesCount(credentials),
      relCount: await this._getRelationshipsCount(credentials),
    };
    return stats;
  }

  private _exploreQueryOfLabel(label: string): string {
    return `MATCH (n:\`${label}\`) RETURN * LIMIT ${LimitConfig.maximalPreviewElements.toString()};`;
  }

  private _exploreQueryOfRelationshipType(relType: string): string {
    return `MATCH (a)-[r:\`${relType}\`]-(b) RETURN * LIMIT ${LimitConfig.maximalPreviewElements.toString()};`;
  }

  private async _getNodesCount(credentials: Credentials): Promise<number> {
    const result: QueryResult = await this._executeQuery(
      credentials,
      'MATCH (n) RETURN count(n) AS nodeCount',
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.tableData,
      ),
    );
    if (result.tableData.length === 0) {
      throw new Error('Unable to get node count from query.');
    }
    return Number(result.tableData[0].get('nodeCount'));
  }

  private async _getRelationshipsCount(
    credentials: Credentials,
  ): Promise<number> {
    const result: QueryResult = await this._executeQuery(
      credentials,
      'MATCH ()-[r]->() RETURN count(r) AS relationshipCount',
      [],
      new LimitConfig(
        LimitConfigType.default,
        LimitConfigCollectionType.tableData,
      ),
    );
    if (result.tableData.length === 0) {
      throw new Error('Unable to get relationship count from query.');
    }
    return Number(result.tableData[0].get('relationshipCount'));
  }
}
