import { SMap } from 'nakar-core/map';
import type { SSet } from 'nakar-core/set';
import {
  type Configuration,
  type Credentials,
  DatabaseType,
  type ExpandNodePreviewResult,
  type GraphDatabaseAdapter,
  type LimitConfig,
  Neo4jAdapter,
  Neo4jDefaultDelegate,
  type Neo4jDelegate,
  type Node,
  type QueryArgument,
  type QueryResult,
  RamenAdapter,
  type SearchCapabilities,
  SparqlAdapter,
  SparqlDefaultDelegate,
  type SparqlDelegate,
  type Stats,
  WikidataAdapter,
} from 'nakar-core/graph-database';
import { match } from 'ts-pattern';

export class GraphDatabase {
  private readonly _adapters: SMap<DatabaseType, GraphDatabaseAdapter>;

  /** Creates database adapters using the supplied delegates or their defaults. */
  public constructor(
    neo4jDelegate: Neo4jDelegate = new Neo4jDefaultDelegate(),
    sparqlDelegate: SparqlDelegate = new SparqlDefaultDelegate(),
  ) {
    this._adapters = new SMap<DatabaseType, GraphDatabaseAdapter>();
    this._adapters.set(DatabaseType.neo4j, new Neo4jAdapter(neo4jDelegate));
    this._adapters.set(DatabaseType.sparql, new SparqlAdapter(sparqlDelegate));
    this._adapters.set(
      DatabaseType.wikidata,
      new WikidataAdapter(sparqlDelegate),
    );
    this._adapters.set(DatabaseType.ramen, new RamenAdapter(neo4jDelegate));
  }

  public async executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).executeQuery(
      credentials,
      query,
      queryArguments,
      limitConfig,
      configuration,
    );
  }

  public async loadConnectingRelationships(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    return await this._getAdapter(
      credentials.databaseType,
    ).loadConnectingRelationships(credentials, nodeIds, configuration);
  }

  public async expandNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    limit: {
      relationships: SSet<string>;
      labels: SSet<string>;
    } | null,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).expandNode(
      credentials,
      nodeIds,
      limit,
      configuration,
    );
  }

  public async expandNodePreview(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<ExpandNodePreviewResult> {
    return await this._getAdapter(credentials.databaseType).expandNodePreview(
      credentials,
      nodeIds,
      configuration,
    );
  }

  public async getStats(credentials: Credentials): Promise<Stats> {
    return await this._getAdapter(credentials.databaseType).getStats(
      credentials,
    );
  }

  public async testConnection(credentials: Credentials): Promise<void> {
    await this._getAdapter(credentials.databaseType).testConnection(
      credentials,
    );
  }

  public validateDatabaseConnectionUrl(
    connectionUrl: string | null,
    databaseType: DatabaseType,
  ): void {
    let url: URL;
    try {
      url = new URL(connectionUrl ?? '');
    } catch {
      throw new Error('Invalid connection URL.');
    }
    const supportedProtocols: string[] = match(databaseType)
      .with(DatabaseType.neo4j, DatabaseType.ramen, (): string[] => [
        'bolt:',
        'bolt+s:',
        'bolt+ssc:',
        'neo4j:',
        'neo4j+s:',
        'neo4j+ssc:',
      ])
      .with(DatabaseType.sparql, DatabaseType.wikidata, (): string[] => [
        'http:',
        'https:',
      ])
      .exhaustive();
    if (url.hostname === '' || !supportedProtocols.includes(url.protocol)) {
      throw new Error('Unsupported connection URL.');
    }
  }

  public async testDatabaseConnection(
    credentials: Credentials,
  ): Promise<{ success: boolean; message: string }> {
    this.validateDatabaseConnectionUrl(
      credentials.connectionUrl,
      credentials.databaseType,
    );
    try {
      const stats: Stats = await this.getStats(credentials);
      return {
        success: true,
        message: `Success: Nodes: ${stats.nodeCount}, Relationships: ${stats.relCount}.`,
      };
    } catch (error: unknown) {
      return {
        success: false,
        message:
          error instanceof Error
            ? `${error.name}: ${error.message}`
            : JSON.stringify(error),
      };
    }
  }

  public async getSearchCapabilities(
    credentials: Credentials,
  ): Promise<SearchCapabilities> {
    return await this._getAdapter(
      credentials.databaseType,
    ).getSearchCapabilities(credentials);
  }

  public async search(
    credentials: Credentials,
    searchTerm: string,
    configuration?: Configuration,
  ): Promise<Node[]> {
    return await this._getAdapter(credentials.databaseType).search(
      credentials,
      searchTerm,
      configuration,
    );
  }

  public async findNodeByNativeId(
    credentials: Credentials,
    nativeNodeId: string,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).findNodeByNativeId(
      credentials,
      nativeNodeId,
      configuration,
    );
  }

  public async expandClusterNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).expandClusterNode(
      credentials,
      nodeIds,
      neighbors,
      configuration,
    );
  }

  public async findRelationshipsByIds(
    credentials: Credentials,
    relationshipIds: string[],
    configuration?: Configuration,
  ): Promise<QueryResult> {
    return await this._getAdapter(
      credentials.databaseType,
    ).findRelationshipsByIds(credentials, relationshipIds, configuration);
  }

  public async findShortestPath(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).findShortestPath(
      credentials,
      nodeIds,
      configuration,
    );
  }

  public async shutdown(): Promise<void> {
    // Ramen shares the Neo4j delegate, so its driver pool is closed once.
    await this._getAdapter(DatabaseType.neo4j).shutdown();
    await this._getAdapter(DatabaseType.sparql).shutdown();
    await this._getAdapter(DatabaseType.wikidata).shutdown();
  }

  private _getAdapter(databaseType: DatabaseType): GraphDatabaseAdapter {
    const adapter: GraphDatabaseAdapter | undefined =
      this._adapters.get(databaseType);
    if (adapter == null) {
      throw new Error(`Unimplemented database type ${databaseType}`);
    }
    return adapter;
  }
}
