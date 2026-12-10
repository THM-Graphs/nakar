import type {
  Neo4jCredentials,
  RamenEdgeConfig,
} from 'nakar-core/graph-database';

/** Neo4j connection parameters and rules for collapsing Ramen annotations. */
export interface RamenCredentials extends Neo4jCredentials {
  ramenEdgeConfig: readonly RamenEdgeConfig[];
}
