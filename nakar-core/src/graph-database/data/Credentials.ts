import type {
  DatabaseType,
  Neo4jCredentials,
  RamenCredentials,
  SparqlCredentials,
  WikidataCredentials,
} from 'nakar-core/graph-database';

/** Connection settings for the selected graph database adapter. */
export type Credentials = {
  nakarId: string;
  nakarTitle: string | null;
} & (
  | (Neo4jCredentials & { databaseType: DatabaseType.neo4j })
  | (RamenCredentials & { databaseType: DatabaseType.ramen })
  | (SparqlCredentials & { databaseType: DatabaseType.sparql })
  | (WikidataCredentials & { databaseType: DatabaseType.wikidata })
);
