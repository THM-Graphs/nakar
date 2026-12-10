import type { ElkNode } from 'elkjs/lib/elk-api';
import type { ElkHierarchyGraph } from './ElkHierarchyGraph';

/** Graph returned by ELK after computing node positions. */
export type LaidOutElkHierarchyGraph = Omit<ElkHierarchyGraph, 'children'> & {
  /** Child nodes with layout coordinates, if present in the result. */
  children?: ElkNode[];
};
