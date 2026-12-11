import {
  DatabaseType,
  type Node as ExternalNode,
} from 'nakar-core/graph-database';
import { SSet } from 'nakar-core/set';
import { type Edge, ElementCreationReason, type Node } from '../index';

export class GraphTestData {
  public static node(id: string): ReturnType<Node['toPlain']> {
    return {
      id,
      nativeId: id,
      labels: ['person'],
      properties: { properties: { name: id } },
      position: { x: 2, y: 3 },
      namesInQuery: [],
      locked: false,
      sourceId: 'db',
      sourceTitle: null,
      compressed: [],
      creationAction: ElementCreationReason.query,
      url: null,
      coverImageUrl: null,
      noteReferences: [],
      scenarioGroups: [],
    };
  }

  public static edge(
    id: string,
    startNodeId: string,
    endNodeId: string,
  ): ReturnType<Edge['toPlain']> {
    return {
      id,
      nativeId: id,
      startNodeId,
      endNodeId,
      type: 'knows',
      compressed: [],
      properties: { properties: { weight: 2 } },
      namesInQuery: [],
      sourceId: 'db',
      sourceTitle: null,
      creationAction: ElementCreationReason.query,
    };
  }

  public static externalNode(id: string): ExternalNode {
    return {
      nativeId: id,
      labels: ['person'],
      properties: { name: 'Ada / Lovelace' },
      keys: new SSet(['person']),
      source: {
        databaseType: DatabaseType.neo4j,
        nakarId: 'db',
        nakarTitle: null,
        connectionUrl: null,
        username: null,
        password: null,
        database: null,
      },
    };
  }
}
