/** A label's visible node count, palette index and distinct contributing sources. */
export interface RenderedLabelData {
  label: string;
  count: number;
  colorIndex: number;
  sources: { id: string; title: string | null }[];
}
