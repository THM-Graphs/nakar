/** A directed connection between nodes in a physical graph. */
export interface PhysicalEdge {
  /** Unique edge identifier. */
  readonly id: string;

  /** Identifier of the source node. */
  readonly startNodeId: string;

  /** Identifier of the destination node. */
  readonly endNodeId: string;

  /** Edge category used to select relationships for layout. */
  readonly edgeType: string;

  /** Display title of the edge. */
  readonly title: string;
}
