import type { ExternalGraphDatabaseCredentials } from '../external-database/data/ExternalGraphDatabaseCredentials';
import type { SMap } from 'nakar-core/map';
import type { SSet } from 'nakar-core/set';
import type { DatabaseReportDatabase } from './DatabaseReportDatabase';

export interface ReportConnection {
  projectLabels: SSet<string>;
  databases: SMap<string, DatabaseReportDatabase>;
  credentials: ExternalGraphDatabaseCredentials;
}
