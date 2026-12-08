import { Flex } from '@strapi/design-system';
import { Page } from '@strapi/strapi/admin';
import type { JSX, ReactNode } from 'react';
import type { DatabaseReport } from '../../../../../lib/external-database-report/DatabaseReport';
import type { DatabaseReportCollectionError } from '../../../../../lib/external-database-report/DatabaseReportCollectionError';
import { DatabaseReportDatabaseLink } from './DatabaseReportDatabaseLink';
import { DatabaseReportEntriesTable } from './DatabaseReportEntriesTable';
import { DatabaseReportTable } from './DatabaseReportTable';

export function DatabaseReportContent(props: {
  state:
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'loaded'; report: DatabaseReport };
}): JSX.Element {
  if (props.state.status === 'loading') {
    return <Page.Loading>Checking database connections…</Page.Loading>;
  }
  if (props.state.status === 'error') {
    return <Page.Error content="Could not load the database report." />;
  }

  const report: DatabaseReport = props.state.report;
  if (report.entries.length === 0 && report.errors.length === 0) {
    return <Page.NoData content="No database connections found." />;
  }

  const collectionErrorRows: ReactNode[][] = report.errors.map(
    (error: DatabaseReportCollectionError): ReactNode[] => [
      error.projectLabel,
      <DatabaseReportDatabaseLink database={error.database} />,
      error.connectionUrl,
      error.error,
    ],
  );

  return (
    <Flex direction="column" alignItems="stretch" gap={6}>
      <DatabaseReportTable
        title="Collection errors"
        statusIcon="⚠️"
        columns={['Project', 'Database', 'Connection URL', 'Error']}
        rows={collectionErrorRows}
      />
      <DatabaseReportEntriesTable
        entries={report.entries}
        status="Unreachable"
      />
      <DatabaseReportEntriesTable entries={report.entries} status="Reachable" />
    </Flex>
  );
}
