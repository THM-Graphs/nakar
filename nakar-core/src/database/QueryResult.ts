import type { PropertyValue } from '../graph/PropertyValue';
import type { NodeData } from '../graph/NodeData';
import type { EdgeData } from '../graph/EdgeData';

/**
 * Contains normalized graph and table data produced by a database adapter.
 */
export interface QueryResult {
  /**
   * Nodes represented by this graph or source result.
   */
  nodes: NodeData[];

  /**
   * Relationships or per-relationship-type settings in the containing data contract.
   */
  edges: EdgeData[];

  /**
   * Normalized query result rows indexed by column name.
   */
  table: Record<string, PropertyValue>[];

  /**
   * Whether the source stopped because its result limit was reached.
   */
  limitReached: boolean;
}
