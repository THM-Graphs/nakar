import { Divider } from '@strapi/design-system';
import { Layouts, Page, SubNav } from '@strapi/strapi/admin';
import type { JSX } from 'react';
import { DatabaseReportPanel } from './external-database-report/DatabaseReportPanel';

export function NakarPage(): JSX.Element {
  return (
    <Layouts.Root
      sideNav={
        <SubNav.Main aria-label="NAKAR">
          <SubNav.Header label="NAKAR" />
          <Divider />
          <SubNav.Content>
            <SubNav.Sections>
              {[
                <SubNav.Section key="database" label="Database">
                  {[
                    <SubNav.Link
                      key="database-report"
                      to="/plugins/nakar"
                      end
                      label="Database Report"
                    />,
                  ]}
                </SubNav.Section>,
              ]}
            </SubNav.Sections>
          </SubNav.Content>
        </SubNav.Main>
      }
    >
      <Page.Main>
        <Page.Title>Database Report</Page.Title>
        <Page.Protect
          permissions={[
            { action: 'plugin::nakar.external-database-report', subject: null },
          ]}
        >
          <DatabaseReportPanel />
        </Page.Protect>
      </Page.Main>
    </Layouts.Root>
  );
}
