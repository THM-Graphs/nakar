import type { DatabaseReportDatabase } from './DatabaseReportDatabase';

export interface DatabaseReportCollectionError {
  projectLabel: string | null;
  database: DatabaseReportDatabase | null;
  connectionUrl: string | null;
  error: string;
}
