import type { ExternalGraphDatabaseCredentials } from '../external-database/data/ExternalGraphDatabaseCredentials';
import type { SMap, SSet } from 'nakar-core';
import type { DatabaseReportDatabase } from './DatabaseReportDatabase';

export interface ReportConnection {
  projectLabels: SSet<string>;
  databases: SMap<string, DatabaseReportDatabase>;
  credentials: ExternalGraphDatabaseCredentials;
}
