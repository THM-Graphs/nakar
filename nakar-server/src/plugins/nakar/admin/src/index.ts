import { Database } from '@strapi/icons';
import type { StrapiApp } from '@strapi/strapi/admin';
import type { ComponentType } from 'react';

export default {
  register(app: StrapiApp): void {
    app.addMenuLink({
      to: `plugins/nakar`,
      icon: Database,
      intlLabel: {
        id: `nakar.plugin.name`,
        defaultMessage: 'NAKAR',
      },
      permissions: [
        { action: 'plugin::nakar.external-database-report', subject: null },
      ],
      // eslint-disable-next-line @typescript-eslint/naming-convention
      Component: async (): Promise<{ default: ComponentType }> => ({
        default: (await import('./NakarPage')).NakarPage,
      }),
    });

    app.registerPlugin({
      id: 'nakar',
      name: 'NAKAR',
    });
  },
};
