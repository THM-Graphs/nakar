import type { Record as Neo4jRecord, RecordShape } from 'neo4j-driver';
import {
  type Credentials,
  DatabaseType,
  type Neo4jCredentials,
  type Neo4jDelegate,
} from 'nakar-core/graph-database';

export class Neo4jTestDelegate implements Neo4jDelegate {
  public static readonly credentials: Credentials = {
    databaseType: DatabaseType.neo4j,
    nakarId: 'neo4j-test',
    nakarTitle: null,
    connectionUrl: 'bolt://neo4j.example',
    username: null,
    password: null,
    database: 'test',
  };

  public readonly queries: {
    credentials: Neo4jCredentials;
    query: string;
    parameters: Record<string, unknown>;
  }[] = [];
  public shutdownCount: number = 0;

  public constructor(
    private readonly _respond: (
      query: string,
    ) => Neo4jRecord<RecordShape<string, unknown>>[],
  ) {}

  public async executeQuery(
    credentials: Neo4jCredentials,
    query: string,
    parameters: Record<string, unknown>,
    onRecord: (record: Neo4jRecord<RecordShape<string, unknown>>) => void,
  ): Promise<void> {
    this.queries.push({
      credentials: credentials,
      query: query,
      parameters: parameters,
    });
    for (const record of this._respond(query)) {
      onRecord(record);
    }
    await Promise.resolve();
  }

  public async shutdown(): Promise<void> {
    this.shutdownCount += 1;
    await Promise.resolve();
  }
}
