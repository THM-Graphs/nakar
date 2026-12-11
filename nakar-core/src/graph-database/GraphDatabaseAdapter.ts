import type { SSet } from 'nakar-core/set';
import type {
  Configuration,
  Credentials,
  ExpandNodePreviewResult,
  LimitConfig,
  Node,
  QueryArgument,
  QueryResult,
  SearchCapabilities,
  Stats,
} from 'nakar-core/graph-database';

export interface GraphDatabaseAdapter {
  executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
    configuration?: Configuration,
  ): Promise<QueryResult>;

  loadConnectingRelationships(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult>;

  expandNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    limit: { relationships: SSet<string>; labels: SSet<string> } | null,
    configuration?: Configuration,
  ): Promise<QueryResult>;

  expandNodePreview(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<ExpandNodePreviewResult>;

  testConnection(credentials: Credentials): Promise<void>;

  getStats(credentials: Credentials): Promise<Stats>;

  getSearchCapabilities(credentials: Credentials): Promise<SearchCapabilities>;

  search(
    credentials: Credentials,
    searchTerm: string,
    configuration?: Configuration,
  ): Promise<Node[]>;

  findNodeByNativeId(
    credentials: Credentials,
    nativeNodeId: string,
    configuration?: Configuration,
  ): Promise<QueryResult>;

  expandClusterNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult>;

  findRelationshipsByIds(
    credentials: Credentials,
    relationshipIds: string[],
    configuration?: Configuration,
  ): Promise<QueryResult>;

  findShortestPath(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult>;

  shutdown(): Promise<void>;
}
