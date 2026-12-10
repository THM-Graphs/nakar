import type { PhysicalNode } from './PhysicalNode';
import type { PhysicalEdge } from './PhysicalEdge';

/** Nodes and edges available to the graph layout and simulation. */
export interface PhysicalGraph {
  /** Nodes indexed by ID, with nullable entries. */
  readonly nodes: Record<string, PhysicalNode | null>;

  /** Edges indexed by ID, with nullable entries. */
  readonly edges: Record<string, PhysicalEdge | null>;
}
