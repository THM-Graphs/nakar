import type { PhysicalGraph } from './physical-graph/PhysicalGraph';
import type { PhysicsPerformance } from './PhysicsPerformance';

/** Graph and timing information emitted on a slow tick. */
export interface PhysicsSimulationEventSlowTick {
  /** Current graph being simulated. */
  graph: PhysicalGraph;

  /** Performance measurements for the update. */
  performance: PhysicsPerformance;
}
