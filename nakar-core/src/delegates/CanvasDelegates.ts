import type { CanvasStorageDelegate } from './CanvasStorageDelegate';
import type { GraphSourceDelegate } from '../database/GraphSourceDelegate';
import type { CanvasAccessDelegate } from './CanvasAccessDelegate';
import type { CanvasEventDelegate } from './CanvasEventDelegate';
import type { PhysicsWorkerDelegate } from './PhysicsWorkerDelegate';
import type { CanvasRuntimeDelegate } from './CanvasRuntimeDelegate';

/**
 * Collects the host-provided boundaries required by an independent LiveCanvas instance.
 */
export interface CanvasDelegates {
  /**
   * Host boundary for canvas persistence and metadata loading.
   */
  storage: CanvasStorageDelegate;

  /**
   * Host boundary for executing Cypher and SPARQL and returning raw results.
   */
  source: GraphSourceDelegate;

  /**
   * Host boundary checking whether a trusted identity may use this canvas.
   */
  access: CanvasAccessDelegate;

  /**
   * Host boundary receiving polymorphic domain events.
   */
  events: CanvasEventDelegate;

  /**
   * Host boundary owning the platform-specific physics worker.
   */
  worker: PhysicsWorkerDelegate;

  /**
   * Host boundary supplying clocks, IDs and timers.
   */
  runtime: CanvasRuntimeDelegate;
}
