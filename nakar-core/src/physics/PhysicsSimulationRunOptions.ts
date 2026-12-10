/** Options for starting or extending a simulation run. */
export interface PhysicsSimulationRunOptions {
  // maxTicks: number | null;
  /** Maximum run time in milliseconds, or `null` for no time limit. */
  maxMs: number | null;
}
