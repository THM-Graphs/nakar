import type { JSX, ReactNode } from 'react';
import { Fragment } from 'react';
import type { DatabaseReportDatabase } from '../../../../../lib/external-database-report/DatabaseReportDatabase';
import type { DatabaseReportEntry } from '../../../../../lib/external-database-report/DatabaseReportEntry';
import { DatabaseReportDatabaseLink } from './DatabaseReportDatabaseLink';
import { DatabaseReportTable } from './DatabaseReportTable';

export function DatabaseReportEntriesTable(props: {
  entries: DatabaseReportEntry[];
  status: DatabaseReportEntry['status'];
}): JSX.Element | null {
  const rows: ReactNode[][] = props.entries
    .filter(
      (entry: DatabaseReportEntry): boolean => entry.status === props.status,
    )
    .map((entry: DatabaseReportEntry): ReactNode[] => [
      entry.projectLabels.join(', '),
      entry.databases.map(
        (database: DatabaseReportDatabase, index: number): JSX.Element => (
          <Fragment key={database.label}>
            {index > 0 && ', '}
            <DatabaseReportDatabaseLink database={database} />
          </Fragment>
        ),
      ),
      entry.connectionUrl,
      entry.databaseType,
      entry.status,
      entry.error,
    ]);

  return (
    <DatabaseReportTable
      title={props.status}
      statusIcon={props.status === 'Reachable' ? '✅' : '❌'}
      columns={[
        'Project',
        'Database',
        'Connection URL',
        'Type',
        'Status',
        'Error',
      ]}
      rows={rows}
    />
  );
}
