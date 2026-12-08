import { resolve } from 'node:path';
import type { Env } from '@strapi/utils/dist/env-helper';

export default ({ env }: { env: Env }): unknown => ({
  nakar: {
    enabled: true,
    resolve: resolve(__dirname, '../src/plugins/nakar'),
  },
  'users-permissions': {
    config: {
      ratelimit: {
        enabled: env.bool('AUTH_RATE_LIMIT_ENABLED', true),
      },
    },
  },
});
