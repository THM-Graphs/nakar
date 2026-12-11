import type { NodeConfiguration } from 'nakar-core/graph-database';
import { SMap } from 'nakar-core/map';
import type { DatabaseService } from '../database/DatabaseService';
import type { Logger } from '@strapi/logger';
import { createChildLogger } from '../logger/createChildLogger';
import type { Modules } from '@strapi/strapi';

export class DatabaseReferenceCache {
  private readonly _logger: Logger = createChildLogger(this);

  private readonly _databaseCache: SMap<
    string,
    Modules.Documents.Result<'api::database-connection.database-connection'>
  >;

  private readonly _nodeConfigurationsCache: SMap<string, NodeConfiguration[]>;

  public constructor(private readonly _database: DatabaseService) {
    this._databaseCache = new SMap();
    this._nodeConfigurationsCache = new SMap();
  }

  public async getDatabase(
    databaseId: string,
  ): Promise<Modules.Documents.Result<'api::database-connection.database-connection'> | null> {
    const foundDatabase:
      | Modules.Documents.Result<'api::database-connection.database-connection'>
      | undefined = this._databaseCache.get(databaseId);
    if (foundDatabase != null) {
      return foundDatabase;
    }

    const db: Modules.Documents.Result<'api::database-connection.database-connection'> =
      await this._database.getDatabase(databaseId);

    this._databaseCache.set(databaseId, db);
    return db;
  }

  public async getNodeConfigurations(
    databaseId: string,
  ): Promise<NodeConfiguration[]> {
    const cached: NodeConfiguration[] | undefined =
      this._nodeConfigurationsCache.get(databaseId);
    if (cached != null) {
      return cached;
    }

    const database: Modules.Documents.Result<'api::database-connection.database-connection'> | null =
      await this.getDatabase(databaseId);
    if (database == null) {
      this._logger.warn(
        `Tried to get node configuration of non-existing database connection: ${databaseId}`,
      );
    }
    const databaseConfigurations: Modules.Documents.Result<'api::node-configuration.node-configuration'>[] =
      database != null
        ? await this._database.getNodeConfigurationsOfDatabase(database)
        : [];
    const nodeConfigurations: NodeConfiguration[] = [];
    for (const config of databaseConfigurations) {
      const fields: Omit<NodeConfiguration, 'type'> = {
        label: config.label ?? null,
        property: config.property ?? null,
        linkTemplate: config.linkTemplate ?? null,
        urlEncode: config.urlEncode ?? false,
      };
      if (config.type === 'image') {
        nodeConfigurations.push({
          ...fields,
          type: 'image',
          valueRegex: config.valueRegex ?? null,
        });
      } else if (config.type === 'link') {
        nodeConfigurations.push({ ...fields, type: 'link' });
      }
    }

    this._nodeConfigurationsCache.set(databaseId, nodeConfigurations);
    return nodeConfigurations;
  }
}
