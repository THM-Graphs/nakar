import type { GraphData } from '../graph/GraphData';
import type { RenderedEdgeData } from '../graph/RenderedEdgeData';
import type { RenderedNodeData } from '../graph/RenderedNodeData';
import type { CanvasData } from './CanvasData';
import type { RenderedLabelData } from './RenderedLabelData';

/** A detached canvas snapshot with derived graph values for presentation. */
export interface RenderedCanvasData extends CanvasData {
  graph: Omit<GraphData, 'nodes' | 'edges'> & {
    nodes: RenderedNodeData[];
    edges: RenderedEdgeData[];
    labels: RenderedLabelData[];
  };
}
