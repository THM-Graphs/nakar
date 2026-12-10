import type { DatabaseType } from './DatabaseType';
import type { RamenEdgeConfig } from '../adapters/ramen/RamenEdgeConfig';

/** Connection settings for the selected graph database adapter. */
export type Credentials = {
  nakarId: string;
  nakarTitle: string | null;
  connectionUrl: string | null;
} & (
  | {
      databaseType: DatabaseType.neo4j;
      username: string | null;
      password: string | null;
      database: string | null;
    }
  | {
      databaseType: DatabaseType.ramen;
      username: string | null;
      password: string | null;
      database: string | null;
      ramenEdgeConfig: readonly RamenEdgeConfig[];
    }
  | { databaseType: DatabaseType.sparql }
  | { databaseType: DatabaseType.wikidata; language: string | null }
);
