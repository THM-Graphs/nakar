import type { NodeData } from './NodeData';
import type { RenderedEdgeTypeData } from './RenderedEdgeTypeData';

/** Node data with the values needed by the renderer and inspector. */
export interface RenderedNodeData extends NodeData {
  title: string;
  radius: number;
  inDegree: number;
  outDegree: number;
  degree: number;
  isCluster: boolean;
  /** Number of members in the cluster, or zero for an individual node. */
  clusterSize: number;
  incomingEdges: RenderedEdgeTypeData[];
  outgoingEdges: RenderedEdgeTypeData[];
}
