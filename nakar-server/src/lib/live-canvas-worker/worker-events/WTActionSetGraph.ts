import type { PhysicalGraph } from 'nakar-core';

export interface WTActionSetGraph {
  type: 'WTActionSetGraph';
  graph: PhysicalGraph;
}
