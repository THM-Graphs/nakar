import type { Node as Neo4jNativeNode } from 'neo4j-driver';
import { SSet } from 'nakar-core/set';
import type { Credentials } from 'nakar-core/graph-database';

export class Neo4jNode {
  public constructor(
    public readonly node: Neo4jNativeNode,
    public readonly keys: SSet<string>,
    public readonly source: Credentials,
  ) {}

  public static fromRawNode(
    node: Neo4jNativeNode,
    key: string | null,
    source: Credentials,
  ): Neo4jNode {
    return new Neo4jNode(
      node,
      key == null ? new SSet() : new SSet([key]),
      source,
    );
  }

  public byMergingWith(other: Neo4jNode): Neo4jNode {
    return new Neo4jNode(
      this.node,
      this.keys.byMerging(other.keys),
      this.source,
    );
  }
}
