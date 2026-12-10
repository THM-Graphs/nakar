import { SMap } from 'nakar-core/map';
import type { SSet } from 'nakar-core/set';
import type { Credentials } from './data/Credentials';
import type { QueryResult } from './data/QueryResult';
import type { ExpandNodePreviewResult } from './data/ExpandNodePreviewResult';
import type { SearchCapabilities } from './data/SearchCapabilities';
import type { Node } from './data/Node';
import type { LimitConfig } from './data/LimitConfig';
import { Neo4jExternalDatabase } from './adapters/neo4j/Neo4jExternalDatabase';
import { SparqlExternalDatabase } from './adapters/sparql/SparqlExternalDatabase';
import type { GraphDatabaseAdapter } from './GraphDatabaseAdapter';
import type { Stats } from './data/Stats';
import { match } from 'ts-pattern';
import { DatabaseType } from './data/DatabaseType';
import { WikidataExternalDatabase } from './adapters/wikidata/WikidataExternalDatabase';
import { RamenExternalDatabase } from './adapters/ramen/RamenExternalDatabase';
import type { QueryArgument } from './data/QueryArgument';

export class GraphDatabase {
  private readonly _adapters: SMap<DatabaseType, GraphDatabaseAdapter>;

  public constructor() {
    this._adapters = new SMap<DatabaseType, GraphDatabaseAdapter>();
    this._adapters.set(DatabaseType.neo4j, new Neo4jExternalDatabase());
    this._adapters.set(DatabaseType.sparql, new SparqlExternalDatabase());
    this._adapters.set(DatabaseType.wikidata, new WikidataExternalDatabase());
    this._adapters.set(DatabaseType.ramen, new RamenExternalDatabase());
  }

  public async executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).executeQuery(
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
    return await this._getAdapter(
      credentials.databaseType,
    ).loadConnectingRelationships(credentials, nodeIds);
  }

  public async expandNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    limit: {
      relationships: SSet<string>;
      labels: SSet<string>;
    } | null,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).expandNode(
      credentials,
      nodeIds,
      limit,
    );
  }

  public async expandNodePreview(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<ExpandNodePreviewResult> {
    return await this._getAdapter(credentials.databaseType).expandNodePreview(
      credentials,
      nodeIds,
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
  ): Promise<Node[]> {
    return await this._getAdapter(credentials.databaseType).search(
      credentials,
      searchTerm,
    );
  }

  public async findNodeByNativeId(
    credentials: Credentials,
    nativeNodeId: string,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).findNodeByNativeId(
      credentials,
      nativeNodeId,
    );
  }

  public async expandClusterNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).expandClusterNode(
      credentials,
      nodeIds,
      neighbors,
    );
  }

  public async findRelationshipsByIds(
    credentials: Credentials,
    relationshipIds: string[],
  ): Promise<QueryResult> {
    return await this._getAdapter(
      credentials.databaseType,
    ).findRelationshipsByIds(credentials, relationshipIds);
  }

  public async findShortestPath(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    return await this._getAdapter(credentials.databaseType).findShortestPath(
      credentials,
      nodeIds,
    );
  }

  public async shutdown(): Promise<void> {
    for (const adapter of this._adapters.values()) {
      await adapter.shutdown();
    }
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
