/** Counts represented relationships of one type in one direction. */
export interface RenderedEdgeTypeData {
  type: string;
  count: number;
  /** Share of this type among the represented relationships in that direction. */
  percentage: number;
}
