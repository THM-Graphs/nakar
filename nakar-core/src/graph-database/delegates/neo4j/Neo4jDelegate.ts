import type { Record as Neo4jRecord, RecordShape } from 'neo4j-driver';
import type { Neo4jCredentials } from 'nakar-core/graph-database';

/** Executes Neo4j queries and delivers native records as they arrive. */
export interface Neo4jDelegate {
  /** Runs a read query and resolves when record delivery is complete. */
  executeQuery(
    credentials: Neo4jCredentials,
    query: string,
    parameters: Record<string, unknown>,
    onRecord: (record: Neo4jRecord<RecordShape<string, unknown>>) => void,
  ): Promise<void>;

  /** Releases resources held by the delegate. */
  shutdown(): Promise<void>;
}
