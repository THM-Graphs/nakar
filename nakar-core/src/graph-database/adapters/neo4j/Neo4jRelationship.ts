import type { Relationship } from 'neo4j-driver';
import { SSet } from 'nakar-core/set';
import type { Credentials } from 'nakar-core/graph-database';

export class Neo4jRelationship {
  public constructor(
    public readonly relationship: Relationship,
    public readonly keys: SSet<string>,
    public readonly source: Credentials,
  ) {}

  public static fromRawRelationship(
    relationship: Relationship,
    key: string | null,
    source: Credentials,
  ): Neo4jRelationship {
    return new Neo4jRelationship(
      relationship,
      key == null ? new SSet() : new SSet([key]),
      source,
    );
  }

  public byMergingWith(other: Neo4jRelationship): Neo4jRelationship {
    return new Neo4jRelationship(
      this.relationship,
      this.keys.byMerging(other.keys),
      this.source,
    );
  }
}
