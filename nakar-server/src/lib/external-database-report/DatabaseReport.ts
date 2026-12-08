import type { DatabaseReportCollectionError } from './DatabaseReportCollectionError';
import type { DatabaseReportEntry } from './DatabaseReportEntry';

export interface DatabaseReport {
  createdAt: string;
  entries: DatabaseReportEntry[];
  errors: DatabaseReportCollectionError[];
}
