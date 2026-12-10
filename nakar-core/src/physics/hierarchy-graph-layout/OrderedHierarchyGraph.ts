import type { PhysicalEdge } from '../physical-graph/PhysicalEdge';

/** Graph elements in the order used to build the ELK input. */
export interface OrderedHierarchyGraph {
  /** Node IDs in layout input order. */
  readonly nodeIds: string[];

  /** Selected edges in layout input order. */
  readonly edges: PhysicalEdge[];
}
