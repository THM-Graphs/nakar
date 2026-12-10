import {
  DatabaseType,
  GraphDatabase,
  QueryArgument,
  QueryArgumentDataType,
  type Credentials,
  type LimitConfig,
  type QueryResult,
  type RamenEdgeConfig,
  type ExpandNodePreviewResult,
  type SearchCapabilities,
  type Node,
  type Stats,
} from 'nakar-core/graph-database';
import type { LiveCanvasArgument } from '../live-canvas/graph/LiveCanvasArgument';
import {
  BadRequestException,
  HttpException,
  Injectable,
  OnModuleDestroy,
} from '@nestjs/common';
import type { Modules } from '@strapi/strapi';
import type { SSet } from 'nakar-core/set';
import { match } from 'ts-pattern';
import { DatabaseService } from '../database/DatabaseService';

interface DatabaseConnectionCredentials {
  databaseType: DatabaseType;
  nakarId: string;
  nakarTitle: string | null;
  connectionUrl: string | null;
  username: string | null;
  password: string | null;
  database: string | null;
  language: string | null;
}

@Injectable()
export class ExternalGraphDatabaseService implements OnModuleDestroy {
  private readonly _graphDatabase: GraphDatabase = new GraphDatabase();

  public constructor(private readonly _database: DatabaseService) {}

  public resolveAdapterType(
    databaseType: NonNullable<
      Modules.Documents.Result<'api::database-connection.database-connection'>['databaseType']
    >,
  ): DatabaseType {
    return match(databaseType)
      .returnType<DatabaseType>()
      .with('neo4j', (): DatabaseType => DatabaseType.neo4j)
      .with('ramen', (): DatabaseType => DatabaseType.ramen)
      .with('sparql', (): DatabaseType => DatabaseType.sparql)
      .with('wikidata', (): DatabaseType => DatabaseType.wikidata)
      .exhaustive();
  }

  public parseCredentials(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
  ): DatabaseConnectionCredentials {
    return {
      databaseType: this.resolveAdapterType(database.databaseType ?? 'neo4j'),
      nakarId: database.documentId,
      nakarTitle: database.title ?? null,
      connectionUrl: database.connectionUrl ?? null,
      username: database.username ?? null,
      password: database.password ?? null,
      database: database.database ?? null,
      language: database.language ?? null,
    };
  }

  public async executeQuery(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    query: string,
    queryArguments: LiveCanvasArgument[],
    limitConfig: LimitConfig,
  ): Promise<QueryResult> {
    return await this._graphDatabase.executeQuery(
      await this._queryCredentials(
        this.parseCredentials(database),
        limitConfig,
      ),
      query,
      queryArguments.map(
        (argument: LiveCanvasArgument): QueryArgument =>
          new QueryArgument({
            identifier: argument.identifier,
            value: argument.value,
            dataType: QueryArgumentDataType[argument.dataType],
          }),
      ),
      limitConfig,
    );
  }

  public async loadConnectingRelationships(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    return await this._graphDatabase.loadConnectingRelationships(
      this._toCredentials(this.parseCredentials(database)),
      nodeIds,
    );
  }

  public async expandNode(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    nodeIds: SSet<string>,
    limit: {
      relationships: SSet<string>;
      labels: SSet<string>;
    } | null,
  ): Promise<QueryResult> {
    return await this._graphDatabase.expandNode(
      this._toCredentials(this.parseCredentials(database)),
      nodeIds,
      limit,
    );
  }

  public async expandNodePreview(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    nodeIds: SSet<string>,
  ): Promise<ExpandNodePreviewResult> {
    return await this._graphDatabase.expandNodePreview(
      this._toCredentials(this.parseCredentials(database)),
      nodeIds,
    );
  }

  public async getStats(
    credentials: DatabaseConnectionCredentials,
  ): Promise<Stats> {
    return await this._graphDatabase.getStats(this._toCredentials(credentials));
  }

  public async testConnection(
    credentials: DatabaseConnectionCredentials,
  ): Promise<void> {
    await this._graphDatabase.testConnection(this._toCredentials(credentials));
  }

  public validateDatabaseConnectionUrl(
    connectionUrl: string | null,
    databaseType: DatabaseType,
  ): void {
    try {
      this._graphDatabase.validateDatabaseConnectionUrl(
        connectionUrl,
        databaseType,
      );
    } catch (error: unknown) {
      throw new BadRequestException(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  public async testDatabaseConnection(
    credentials: DatabaseConnectionCredentials,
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
      if (error instanceof HttpException) {
        throw error;
      }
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
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
  ): Promise<SearchCapabilities> {
    return await this._graphDatabase.getSearchCapabilities(
      this._toCredentials(this.parseCredentials(database)),
    );
  }

  public async search(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    searchTerm: string,
  ): Promise<Node[]> {
    return await this._graphDatabase.search(
      this._toCredentials(this.parseCredentials(database)),
      searchTerm,
    );
  }

  public async findNodeByNativeId(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    nativeNodeId: string,
  ): Promise<QueryResult> {
    return await this._graphDatabase.findNodeByNativeId(
      this._toCredentials(this.parseCredentials(database)),
      nativeNodeId,
    );
  }

  public async expandClusterNode(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
  ): Promise<QueryResult> {
    return await this._graphDatabase.expandClusterNode(
      this._toCredentials(this.parseCredentials(database)),
      nodeIds,
      neighbors,
    );
  }

  public async findRelationshipsByIds(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    relationshipIds: string[],
  ): Promise<QueryResult> {
    return await this._graphDatabase.findRelationshipsByIds(
      this._toCredentials(this.parseCredentials(database)),
      relationshipIds,
    );
  }

  public async findShortestPath(
    database: Modules.Documents.Result<'api::database-connection.database-connection'>,
    nodeIds: SSet<string>,
  ): Promise<QueryResult> {
    return await this._graphDatabase.findShortestPath(
      this._toCredentials(this.parseCredentials(database)),
      nodeIds,
    );
  }

  public async onModuleDestroy(): Promise<void> {
    await this._graphDatabase.shutdown();
  }

  private _toCredentials(
    credentials: DatabaseConnectionCredentials,
  ): Credentials {
    const databaseType: DatabaseType = credentials.databaseType;
    if (databaseType === DatabaseType.ramen) {
      return { ...credentials, databaseType, ramenEdgeConfig: [] };
    }
    return { ...credentials, databaseType };
  }

  private async _queryCredentials(
    database: DatabaseConnectionCredentials,
    limitConfig: LimitConfig,
  ): Promise<Credentials> {
    const credentials: Credentials = this._toCredentials(database);
    if (
      credentials.databaseType !== DatabaseType.ramen ||
      !limitConfig.shouldCollectGraphElements()
    ) {
      return credentials;
    }
    const rules: Modules.Documents.Result<'api::ramen-edge-title-rule.ramen-edge-title-rule'>[] =
      await this._database.getRamenEdgeTitleRules(credentials.nakarId);
    const ramenEdgeConfig: RamenEdgeConfig[] = [];
    for (const rule of rules) {
      if (rule.annotationType != null) {
        ramenEdgeConfig.push({
          annotationType: rule.annotationType,
          titleProperty: rule.titleProperty ?? null,
        });
      }
    }
    return { ...credentials, ramenEdgeConfig };
  }
}
