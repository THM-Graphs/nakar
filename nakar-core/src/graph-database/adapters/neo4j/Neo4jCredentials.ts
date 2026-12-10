/** Connection parameters used to run Neo4j queries. */
export interface Neo4jCredentials {
  connectionUrl: string | null;
  username: string | null;
  password: string | null;
  database: string | null;
}
