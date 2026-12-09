import type { StorageDelegate } from '../storage/StorageDelegate';
import type { GraphSourceDelegate } from '../database/GraphSourceDelegate';
import type { AccessDelegate } from '../users/AccessDelegate';
import type { EventDelegate } from '../events/EventDelegate';
import type { PhysicsWorkerDelegate } from '../physics/PhysicsWorkerDelegate';
import type { RuntimeDelegate } from '../runtime/RuntimeDelegate';

/**
 * Collects the host-provided boundaries required by an independent Canvas instance.
 */
export interface Delegates {
  /**
   * Host boundary for canvas persistence and metadata loading.
   */
  storage: StorageDelegate;

  /**
   * Host boundary for executing Cypher and SPARQL and returning raw results.
   */
  source: GraphSourceDelegate;

  /**
   * Host boundary checking whether a trusted identity may use this canvas.
   */
  access: AccessDelegate;

  /**
   * Host boundary receiving polymorphic domain events.
   */
  events: EventDelegate;

  /**
   * Host boundary owning the platform-specific physics worker.
   */
  worker: PhysicsWorkerDelegate;

  /**
   * Host boundary supplying clocks, IDs and timers.
   */
  runtime: RuntimeDelegate;
}
