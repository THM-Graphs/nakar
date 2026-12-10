import type { EdgeStats } from './EdgeStats';
import type { LabelStats } from './LabelStats';

export interface Stats {
  relTypeCount: number | null;
  labelCount: number | null;
  relCount: number | null;
  nodeCount: number | null;
  labels: LabelStats[] | null;
  rels: EdgeStats[] | null;
}
