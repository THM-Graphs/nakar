import type { SSet } from 'nakar-core/set';
import type { Credentials } from './data/Credentials';
import type { QueryResult } from './data/QueryResult';
import type { ExpandNodePreviewResult } from './data/ExpandNodePreviewResult';
import type { SearchCapabilities } from './data/SearchCapabilities';
import type { Node } from './data/Node';
import type { LimitConfig } from './data/LimitConfig';
import type { Stats } from './data/Stats';
import type { QueryArgument } from './data/QueryArgument';

export interface GraphDatabaseAdapter {
  executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
  ): Promise<QueryResult>;

  loadConnectingRelationships(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult>;

  expandNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    limit: { relationships: SSet<string>; labels: SSet<string> } | null,
  ): Promise<QueryResult>;

  expandNodePreview(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<ExpandNodePreviewResult>;

  testConnection(credentials: Credentials): Promise<void>;

  getStats(credentials: Credentials): Promise<Stats>;

  getSearchCapabilities(credentials: Credentials): Promise<SearchCapabilities>;

  search(credentials: Credentials, searchTerm: string): Promise<Node[]>;

  findNodeByNativeId(
    credentials: Credentials,
    nativeNodeId: string,
  ): Promise<QueryResult>;

  expandClusterNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
  ): Promise<QueryResult>;

  findRelationshipsByIds(
    credentials: Credentials,
    relationshipIds: string[],
  ): Promise<QueryResult>;

  findShortestPath(
    credentials: Credentials,
    nodeIds: SSet<string>,
  ): Promise<QueryResult>;

  shutdown(): Promise<void>;
}
