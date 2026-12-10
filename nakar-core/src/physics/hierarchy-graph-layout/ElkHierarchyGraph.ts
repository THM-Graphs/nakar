import type { ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api';

/** Root graph passed to ELK for hierarchical layout. */
export interface ElkHierarchyGraph extends ElkNode {
  /** Nodes to position within the root graph. */
  children: ElkNode[];

  /** Directed edges used to arrange the nodes. */
  edges: ElkExtendedEdge[];
}
