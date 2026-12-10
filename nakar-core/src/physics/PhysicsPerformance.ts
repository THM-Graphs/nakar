/** Timing and load measurements for a simulation update. */
export interface PhysicsPerformance {
  /** Performance classification for the measured tick duration. */
  performance: 'good' | 'bad';

  /** Ratio of the average tick duration to the target tick duration. */
  loadPercent: number;

  /** Average tick duration in milliseconds. */
  tickDuration: number;

  /** Number of physics ticks measured in this update. */
  tickCount: number;
}
