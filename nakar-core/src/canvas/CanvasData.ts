import type { GraphData } from '../graph/GraphData';
import type { ViewSettingsData } from '../view-settings/ViewSettingsData';

/**
 * Contains the complete structured-cloneable canvas snapshot: graph content and visualization settings.
 */
export interface CanvasData {
  /** Persisted title, when supplied. Older snapshots may omit it. */
  title?: string | null;

  /**
   * Complete graph, query, note and scenario state.
   */
  graph: GraphData;

  /**
   * Visualization configuration associated with the graph.
   */
  viewSettings: ViewSettingsData;
}
