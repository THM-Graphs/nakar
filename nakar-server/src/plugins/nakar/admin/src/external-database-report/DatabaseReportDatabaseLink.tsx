import { Link } from '@strapi/design-system';
import type { JSX } from 'react';
import type { DatabaseReportDatabase } from '../../../../../lib/external-database-report/DatabaseReportDatabase';

export function DatabaseReportDatabaseLink(props: {
  database: DatabaseReportDatabase | null;
}): JSX.Element | null {
  if (props.database == null) {
    return null;
  }
  if (props.database.browserUrl == null) {
    return <>{props.database.label}</>;
  }
  return (
    <Link href={props.database.browserUrl} isExternal>
      {props.database.label}
    </Link>
  );
}
