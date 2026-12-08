import { Button, Typography } from '@strapi/design-system';
import { ArrowClockwise } from '@strapi/icons';
import { getFetchClient, Layouts } from '@strapi/strapi/admin';
import type { Dispatch, JSX, SetStateAction } from 'react';
import { useCallback, useEffect, useState } from 'react';
import type { DatabaseReport } from '../../../../../lib/external-database-report/DatabaseReport';
import { DatabaseReportContent } from './DatabaseReportContent';

export function DatabaseReportPanel(): JSX.Element {
  const reportDateTimeFormat: (date: Date) => string = useCallback(
    (date: Date): string =>
      new Intl.DateTimeFormat(undefined, {
        dateStyle: 'short',
        timeStyle: 'medium',
      }).format(date),
    [],
  );
  const [state, setState]: [
    Parameters<typeof DatabaseReportContent>[0]['state'],
    Dispatch<
      SetStateAction<Parameters<typeof DatabaseReportContent>[0]['state']>
    >,
  ] = useState<Parameters<typeof DatabaseReportContent>[0]['state']>({
    status: 'loading',
  });
  const [requestNumber, setRequestNumber]: [
    number,
    Dispatch<SetStateAction<number>>,
  ] = useState(0);

  useEffect((): (() => void) => {
    const controller: AbortController = new AbortController();
    getFetchClient({ signal: controller.signal })
      .post<DatabaseReport>('/nakar/external-database-report')
      .then((response: { data: DatabaseReport }): void => {
        if (!controller.signal.aborted) {
          setState({ status: 'loaded', report: response.data });
        }
      })
      .catch((): void => {
        if (!controller.signal.aborted) {
          setState({ status: 'error' });
        }
      });
    return (): void => {
      controller.abort();
    };
  }, [requestNumber]);

  function reload(): void {
    setState({ status: 'loading' });
    setRequestNumber((previous: number): number => previous + 1);
  }

  return (
    <>
      <Layouts.Header
        title="Database Report"
        subtitle={
          state.status === 'loaded' && (
            <>
              <Typography variant="epsilon" textColor="neutral600" tag="p">
                <time dateTime={state.report.createdAt}>
                  Generated on{' '}
                  {reportDateTimeFormat(new Date(state.report.createdAt))}
                </time>
              </Typography>
            </>
          )
        }
        primaryAction={
          <Button
            startIcon={<ArrowClockwise />}
            loading={state.status === 'loading'}
            onClick={reload}
          >
            Refresh
          </Button>
        }
      />
      <Layouts.Content>
        <DatabaseReportContent state={state} />
      </Layouts.Content>
    </>
  );
}
