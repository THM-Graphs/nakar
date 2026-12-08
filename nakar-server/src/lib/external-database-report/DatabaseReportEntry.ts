import type { DatabaseReportDatabase } from './DatabaseReportDatabase';

export interface DatabaseReportEntry {
  projectLabels: string[];
  databases: DatabaseReportDatabase[];
  connectionUrl: string | null;
  databaseType: string;
  status: 'Reachable' | 'Unreachable';
  error: string | null;
}
