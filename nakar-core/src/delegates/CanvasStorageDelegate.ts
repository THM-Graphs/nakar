import type { CanvasData } from '../canvas/CanvasData';
import type { GraphData } from '../graph/GraphData';
import type { MergeData } from '../graph/MergeData';
import type { NoteData } from '../graph/NoteData';
import type { DatabaseSource } from '../database/DatabaseSource';
import type { ScenarioData } from '../scenario/ScenarioData';
import type { ScenarioGroupData } from '../scenario/ScenarioGroupData';

/**
 * Loads and stores normalized domain data without exposing persistence-specific APIs to the canvas.
 */
export interface CanvasStorageDelegate {
  /**
   * Loads a detached canvas snapshot or returns null when it does not exist.
   * @param canvasId - Canonical identity of the canvas.
   * @returns A detached stored canvas snapshot, or null when no snapshot exists.
   */
  load(canvasId: string): Promise<CanvasData | null>;

  /**
   * Persists a detached snapshot under the requested canvas identity.
   * LiveCanvas calls this automatically after persistent changes, as well as for
   * explicit saves, history restoration and optional final persistence.
   * Resolving acknowledges this snapshot; rejecting reports failure and leaves
   * automatic persistence pending for a later retry.
   * @param canvasId - Canonical identity of the canvas.
   * @param data - Data object or snapshot used to initialize the operation.
   * @returns A promise that settles when the operation completes.
   */
  save(canvasId: string, data: CanvasData): Promise<void>;

  /**
   * Returns the current graph sources available to this canvas.
   * @param canvasId - Canonical identity of the canvas.
   * @returns Only sources the host has made available to the requested canvas.
   */
  getSources(canvasId: string): Promise<DatabaseSource[]>;

  /**
   * Returns notes relevant to the supplied graph.
   * @param canvasId - Canonical identity of the canvas.
   * @param graph - Graph whose data is read or modified.
   * @returns Detached notes relevant to the requested graph.
   */
  getNotes(canvasId: string, graph: GraphData): Promise<NoteData[]>;

  /**
   * Returns the scenario groups available to this canvas.
   */
  getScenarioGroups(canvasId: string): Promise<ScenarioGroupData[]>;

  /**
   * Returns the cross-source property-linking rules for this canvas.
   */
  getMergeRules(canvasId: string): Promise<MergeData[]>;

  /**
   * Returns a detached scenario definition, or null if it is unavailable to this canvas.
   */
  getScenario(
    canvasId: string,
    scenarioId: string,
  ): Promise<ScenarioData | null>;
}
