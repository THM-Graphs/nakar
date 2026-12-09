import type { EdgeData } from './EdgeData';

/** Relationship data with the values needed by the renderer and inspector. */
export interface RenderedEdgeData extends EdgeData {
  width: number;
  /** Palette override, or null when the renderer should use its default. */
  colorIndex: number | null;
  isLoop: boolean;
  /** Number of visible relationships between the two nodes, in either direction. */
  parallelCount: number;
  /** Signed curve offset, or a zero-based index for loops on the same node. */
  parallelIndex: number;
  isCluster: boolean;
  /** Number of members in the cluster, or zero for an individual relationship. */
  clusterSize: number;
}
