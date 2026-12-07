import { Injectable } from '@nestjs/common';
import type { Modules } from '@strapi/strapi';
import { DatabaseService } from '../database/DatabaseService';
import { ExternalGraphDatabaseService } from '../external-database/ExternalGraphDatabaseService';
import type { ExternalGraphDatabaseCredentials } from '../external-database/data/ExternalGraphDatabaseCredentials';
import { SMap } from '../../packages/map/Map';
import { SSet } from '../../packages/set/Set';
import type { DatabaseReport } from './DatabaseReport';
import type { DatabaseReportCollectionError } from './DatabaseReportCollectionError';
import type { DatabaseReportDatabase } from './DatabaseReportDatabase';
import type { DatabaseReportEntry } from './DatabaseReportEntry';
import type { ReportConnection } from './ReportConnection';

@Injectable()
export class ExternalGraphDatabaseReportService {
  private _pendingReport: Promise<DatabaseReport> | null = null;

  public constructor(
    private readonly _database: DatabaseService,
    private readonly _graphDatabase: ExternalGraphDatabaseService,
  ) {}

  public async createReport(): Promise<DatabaseReport> {
    this._pendingReport ??= this._createReport().finally((): void => {
      this._pendingReport = null;
    });
    return await this._pendingReport;
  }

  private async _createReport(): Promise<DatabaseReport> {
    let projects: Modules.Documents.Result<'api::project.project'>[];
    try {
      projects = await strapi.documents('api::project.project').findMany({
        status: 'published',
        sort: 'title:asc',
      });
    } catch (error: unknown) {
      return {
        createdAt: new Date().toISOString(),
        entries: [],
        errors: [
          {
            projectLabel: null,
            database: null,
            connectionUrl: null,
            error: this._errorMessage(error),
          },
        ],
      };
    }

    const errors: DatabaseReportCollectionError[] = [];
    const connections: ReportConnection[] = (
      await Promise.all(
        projects.map(
          async (
            project: Modules.Documents.Result<'api::project.project'>,
          ): Promise<ReportConnection[]> =>
            await this._collectProjectConnections(project, errors),
        ),
      )
    ).flat();
    const uniqueConnections: SMap<string, ReportConnection> = new SMap<
      string,
      ReportConnection
    >();
    for (const connection of connections) {
      const credentials: ExternalGraphDatabaseCredentials =
        connection.credentials;
      const key: string = JSON.stringify([
        credentials.databaseType,
        credentials.connectionUrl,
        credentials.username ?? '',
        credentials.database,
      ]);
      const existing: ReportConnection | undefined = uniqueConnections.get(key);
      if (existing == null) {
        uniqueConnections.set(key, connection);
      } else {
        for (const label of connection.projectLabels) {
          existing.projectLabels.add(label);
        }
        for (const reportDatabase of connection.databases.values()) {
          existing.databases.set(reportDatabase.label, reportDatabase);
        }
      }
    }

    const entries: DatabaseReportEntry[] = await Promise.all(
      uniqueConnections
        .toValueArray()
        .map(
          async (
            connection: ReportConnection,
          ): Promise<DatabaseReportEntry> => {
            const credentials: ExternalGraphDatabaseCredentials =
              connection.credentials;
            const entry: DatabaseReportEntry = {
              projectLabels: connection.projectLabels.toArray(),
              databases: connection.databases.toValueArray(),
              connectionUrl: this._displayConnectionUrl(
                credentials.connectionUrl,
              ),
              databaseType: credentials.databaseType,
              status: 'Reachable',
              error: null,
            };
            try {
              await this._graphDatabase.testConnection(credentials);
              return entry;
            } catch (error: unknown) {
              return {
                ...entry,
                status: 'Unreachable',
                error: this._errorMessage(
                  error,
                  credentials.connectionUrl,
                  credentials.password,
                ),
              };
            }
          },
        ),
    );

    entries.sort(
      (left: DatabaseReportEntry, right: DatabaseReportEntry): number =>
        left.projectLabels
          .join(', ')
          .localeCompare(right.projectLabels.join(', ')) ||
        left.databases
          .map(
            (databaseEntry: DatabaseReportDatabase): string =>
              databaseEntry.label,
          )
          .join(', ')
          .localeCompare(
            right.databases
              .map(
                (databaseEntry: DatabaseReportDatabase): string =>
                  databaseEntry.label,
              )
              .join(', '),
          ),
    );
    errors.sort(
      (
        left: DatabaseReportCollectionError,
        right: DatabaseReportCollectionError,
      ): number =>
        (left.projectLabel ?? '').localeCompare(right.projectLabel ?? '') ||
        (left.database?.label ?? '').localeCompare(
          right.database?.label ?? '',
        ) ||
        left.error.localeCompare(right.error),
    );
    return { createdAt: new Date().toISOString(), entries, errors };
  }

  private async _collectProjectConnections(
    project: Modules.Documents.Result<'api::project.project'>,
    errors: DatabaseReportCollectionError[],
  ): Promise<ReportConnection[]> {
    const projectLabel: string = `${project.title ?? 'Untitled project'} (${project.documentId})`;
    let connections: Modules.Documents.Result<'api::database-connection.database-connection'>[];
    try {
      connections =
        await this._database.getDatabaseConnectionsOfProject(project);
    } catch (error: unknown) {
      errors.push({
        projectLabel,
        database: null,
        connectionUrl: null,
        error: this._errorMessage(error),
      });
      return [];
    }

    const collected: (ReportConnection | null)[] = await Promise.all(
      connections.map(
        async (
          connection: Modules.Documents.Result<'api::database-connection.database-connection'>,
        ): Promise<ReportConnection | null> => {
          const reportDatabase: DatabaseReportDatabase = {
            label: `${connection.title ?? 'Untitled database'} (${connection.documentId})`,
            browserUrl: this._getBrowserUrl(connection.browserUrl),
          };
          const connectionUrl: string | null = connection.connectionUrl ?? null;
          try {
            const document: Modules.Documents.Result<'api::database-connection.database-connection'> =
              await this._database.getDatabase(connection.documentId);
            const credentials: ExternalGraphDatabaseCredentials =
              this._graphDatabase.parseCredentials(document);
            return {
              projectLabels: new SSet([projectLabel]),
              databases: new SMap([[reportDatabase.label, reportDatabase]]),
              credentials,
            };
          } catch (error: unknown) {
            errors.push({
              projectLabel,
              database: reportDatabase,
              connectionUrl: this._displayConnectionUrl(connectionUrl),
              error: this._errorMessage(error, connectionUrl),
            });
            return null;
          }
        },
      ),
    );
    return collected.filter(
      (connection: ReportConnection | null): connection is ReportConnection =>
        connection != null,
    );
  }

  private _getBrowserUrl(browserUrl: string | null | undefined): string | null {
    const url: URL | null = URL.parse(browserUrl ?? '');
    if (
      url == null ||
      (url.protocol !== 'http:' && url.protocol !== 'https:')
    ) {
      return null;
    }
    return url.href;
  }

  private _displayConnectionUrl(connectionUrl: string | null): string | null {
    const url: URL | null = URL.parse(connectionUrl ?? '');
    if (url == null || url.hostname === '') {
      return null;
    }
    if (
      url.username === '' &&
      url.password === '' &&
      url.search === '' &&
      url.hash === ''
    ) {
      return connectionUrl;
    }
    url.username = '';
    url.password = '';
    url.search = '';
    url.hash = '';
    return url.href;
  }

  private _errorMessage(
    error: unknown,
    connectionUrl: string | null = null,
    password: string | null = null,
  ): string {
    let message: string =
      error instanceof Error ? error.message : String(error);
    if (connectionUrl != null && connectionUrl !== '') {
      message = message.replaceAll(
        connectionUrl,
        (): string =>
          this._displayConnectionUrl(connectionUrl) ?? '[redacted URL]',
      );
    }
    if (password != null && password !== '') {
      message = message.replaceAll(password, '[redacted]');
    }
    return message;
  }
}
