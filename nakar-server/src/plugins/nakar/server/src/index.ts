import type { Core } from '@strapi/strapi';
import { externalDatabaseReportController } from './controllers/ExternalDatabaseReportController';
import type strapiAdmin from '@strapi/admin/strapi-server';

export default {
  async register(context: { strapi: Core.Strapi }): Promise<void> {
    type ActionProvider =
      (typeof strapiAdmin)['services']['permission']['actionProvider'];

    const permissionService: Core.Service =
      context.strapi.service('admin::permission');

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const actionProvider: ActionProvider = permissionService[
      'actionProvider'
    ] as ActionProvider;

    await actionProvider.registerMany([
      {
        section: 'plugins',
        displayName: 'View database report',
        uid: 'external-database-report',
        pluginName: 'nakar',
        subCategory: 'database',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        category: undefined as unknown as string,
      },
    ]);
  },
  controllers: {
    externalDatabaseReport: externalDatabaseReportController,
  },
  routes: {
    admin: {
      type: 'admin',
      routes: [
        {
          method: 'POST',
          path: '/external-database-report',
          handler: 'externalDatabaseReport.read',
          config: {
            policies: [
              'admin::isAuthenticatedAdmin',
              {
                name: 'admin::hasPermissions',
                config: { actions: ['plugin::nakar.external-database-report'] },
              },
            ],
          },
          info: {},
        },
      ],
    },
  },
} satisfies Partial<Core.Module>;
