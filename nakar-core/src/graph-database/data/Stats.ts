import type { EdgeStats, LabelStats } from 'nakar-core/graph-database';

export interface Stats {
  relTypeCount: number | null;
  labelCount: number | null;
  relCount: number | null;
  nodeCount: number | null;
  labels: LabelStats[] | null;
  rels: EdgeStats[] | null;
}
