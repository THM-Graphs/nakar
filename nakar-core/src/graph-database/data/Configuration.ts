import type { RamenConfiguration } from 'nakar-core/graph-database';
import type { WikidataConfiguration } from 'nakar-core/graph-database';
import type { DatabaseType } from './DatabaseType';
import type { NodeConfiguration } from './NodeConfiguration';

/** Settings for interpreting results from the selected database adapter. */
export type Configuration = {
  nodeConfigurations: readonly NodeConfiguration[];
} & (
  | { databaseType: DatabaseType.neo4j }
  | (RamenConfiguration & { databaseType: DatabaseType.ramen })
  | { databaseType: DatabaseType.sparql }
  | (WikidataConfiguration & { databaseType: DatabaseType.wikidata })
);
