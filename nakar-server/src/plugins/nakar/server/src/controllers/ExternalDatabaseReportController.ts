import type { Core } from '@strapi/strapi';
import { getNestApplication } from '../../../../../lib/application/main';
import { ExternalGraphDatabaseReportService } from '../../../../../lib/external-database-report/ExternalGraphDatabaseReportService';
import type { Context } from 'koa';
import type { NestExpressApplication } from '@nestjs/platform-express';

export const externalDatabaseReportController: Core.Controller = {
  async read(ctx: Context): Promise<void> {
    const app: NestExpressApplication | null = getNestApplication();
    if (app == null) {
      ctx.throw(503, 'The NAKAR application is unavailable.');
    }

    const reportService: ExternalGraphDatabaseReportService = app.get(
      ExternalGraphDatabaseReportService,
    );
    ctx.set('Cache-Control', 'no-store');
    ctx.body = await reportService.createReport();
  },
};
