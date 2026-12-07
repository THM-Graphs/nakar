import type { ExternalGraphDatabaseCredentials } from '../external-database/data/ExternalGraphDatabaseCredentials';
import type { SMap } from '../../packages/map/Map';
import type { SSet } from '../../packages/set/Set';
import type { DatabaseReportDatabase } from './DatabaseReportDatabase';

export interface ReportConnection {
  projectLabels: SSet<string>;
  databases: SMap<string, DatabaseReportDatabase>;
  credentials: ExternalGraphDatabaseCredentials;
}
