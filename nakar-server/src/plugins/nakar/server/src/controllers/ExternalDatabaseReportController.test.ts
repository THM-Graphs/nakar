import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { SuiteContext, TestContext } from 'node:test';
import { after, before, describe, test } from 'node:test';
import z from 'zod';
import { E2ETestManager } from '../../../../../e2e/E2ETestManager';
import type { E2ETestApplicationUser } from '../../../../../e2e/E2ETestApplicationUser';
import { suiteOptions } from '../../../../../e2e/suiteOptions';
import type { DatabaseReport } from '../../../../../lib/external-database-report/DatabaseReport';
import type { DatabaseReportDatabase } from '../../../../../lib/external-database-report/DatabaseReportDatabase';
import type { PostAuthResponseBodyDto } from '../../../../../lib/http/routes/auth/dto/PostAuthResponseBodyDto';

interface AdminRolePermission {
  action: string;
  subject: null;
}

const reportDatabaseSchema: z.ZodType<DatabaseReportDatabase> = z.strictObject({
  label: z.string(),
  browserUrl: z.string().nullable(),
});

const databaseReportSchema: z.ZodType<DatabaseReport> = z.strictObject({
  createdAt: z.iso.datetime(),
  entries: z.array(
    z.strictObject({
      projectLabels: z.array(z.string()),
      databases: z.array(reportDatabaseSchema),
      connectionUrl: z.string().nullable(),
      databaseType: z.string(),
      status: z.enum(['Reachable', 'Unreachable']),
      error: z.string().nullable(),
    }),
  ),
  errors: z.array(
    z.strictObject({
      projectLabel: z.string().nullable(),
      database: reportDatabaseSchema.nullable(),
      connectionUrl: z.string().nullable(),
      error: z.string(),
    }),
  ),
});

async function createAdminSession(
  manager: E2ETestManager,
  permissions: AdminRolePermission[],
  testContext: TestContext,
): Promise<string> {
  const headers: Headers = new Headers([
    ['Authorization', `Bearer ${manager.context.admin.token}`],
    ['Content-Type', 'application/json'],
  ]);
  const roleResponse: Response = await fetch(
    `${manager.strapiUrl}/admin/roles`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: `Report role ${randomUUID()}`,
      } satisfies { name: string }),
      signal: testContext.signal,
    },
  );
  const roleJson: unknown = await roleResponse.json();
  assert.equal(roleResponse.status, 201, JSON.stringify(roleJson));
  const roleId: number = z
    .object({ data: z.object({ id: z.int().positive() }) })
    .parse(roleJson).data.id;

  const permissionsResponse: Response = await fetch(
    `${manager.strapiUrl}/admin/roles/${roleId.toString()}/permissions`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify({ permissions } satisfies {
        permissions: AdminRolePermission[];
      }),
      signal: testContext.signal,
    },
  );
  const permissionsJson: unknown = await permissionsResponse.json();
  assert.equal(
    permissionsResponse.status,
    200,
    JSON.stringify(permissionsJson),
  );
  const assignedPermissions: AdminRolePermission[] = z
    .object({
      data: z.array(z.object({ action: z.string(), subject: z.null() })),
    })
    .parse(permissionsJson).data;
  assert.deepEqual(assignedPermissions, permissions);

  const inviteResponse: Response = await fetch(
    `${manager.strapiUrl}/admin/users`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        firstname: 'Report',
        email: `admin-${randomUUID()}@example.test`,
        roles: [roleId],
      } satisfies { firstname: string; email: string; roles: number[] }),
      signal: testContext.signal,
    },
  );
  const inviteJson: unknown = await inviteResponse.json();
  assert.equal(inviteResponse.status, 201, JSON.stringify(inviteJson));
  const registrationToken: string = z
    .object({ data: z.object({ registrationToken: z.string().min(1) }) })
    .parse(inviteJson).data.registrationToken;

  const registerResponse: Response = await fetch(
    `${manager.strapiUrl}/admin/register`,
    {
      method: 'POST',
      headers: new Headers([['Content-Type', 'application/json']]),
      body: JSON.stringify({
        registrationToken,
        userInfo: { firstname: 'Report', password: `Aa1-${randomUUID()}` },
      } satisfies {
        registrationToken: string;
        userInfo: { firstname: string; password: string };
      }),
      signal: testContext.signal,
    },
  );
  const registerJson: unknown = await registerResponse.json();
  assert.equal(registerResponse.status, 200, JSON.stringify(registerJson));
  return z
    .object({ data: z.object({ token: z.string().min(1) }) })
    .parse(registerJson).data.token;
}

describe(
  '/nakar/external-database-report',
  suiteOptions,
  (suiteContext: SuiteContext): void => {
    const manager: E2ETestManager = new E2ETestManager();

    before(
      async (): Promise<void> => {
        await manager.createAndStartApp(suiteContext);
      },
      { timeout: Infinity },
    );

    after(async (): Promise<void> => {
      await manager.destroy(suiteContext);
    });

    describe('POST', (): void => {
      describe('200', (): void => {
        test('returns the report to an administrator with the database report permission', async (testContext: TestContext): Promise<void> => {
          // given
          const token: string = await createAdminSession(
            manager,
            [
              {
                action: 'plugin::nakar.external-database-report',
                subject: null,
              },
            ],
            testContext,
          );

          // when
          const response: Response = await fetch(
            `${manager.strapiUrl}/nakar/external-database-report`,
            {
              method: 'POST',
              headers: new Headers([['Authorization', `Bearer ${token}`]]),
              signal: testContext.signal,
            },
          );

          // then
          assert.equal(response.status, 200);
          databaseReportSchema.parse(await response.json());
        });
      });

      describe('401', (): void => {
        test('rejects a request without authentication', async (testContext: TestContext): Promise<void> => {
          // when
          const response: Response = await fetch(
            `${manager.strapiUrl}/nakar/external-database-report`,
            { method: 'POST', signal: testContext.signal },
          );

          // then
          assert.equal(response.status, 401);
        });

        test('rejects a token issued to an authenticated application user', async (testContext: TestContext): Promise<void> => {
          // given
          const user: E2ETestApplicationUser =
            await manager.registerUser(testContext);
          const login: PostAuthResponseBodyDto = await manager.loginUser(
            user.username,
            user.password,
            testContext,
          );

          // when
          const response: Response = await fetch(
            `${manager.strapiUrl}/nakar/external-database-report`,
            {
              method: 'POST',
              headers: new Headers([['Authorization', `Bearer ${login.jwt}`]]),
              signal: testContext.signal,
            },
          );

          // then
          assert.equal(response.status, 401);
        });
      });

      describe('403', (): void => {
        test('rejects an administrator without the database report permission', async (testContext: TestContext): Promise<void> => {
          // given
          const token: string = await createAdminSession(
            manager,
            [],
            testContext,
          );

          // when
          const response: Response = await fetch(
            `${manager.strapiUrl}/nakar/external-database-report`,
            {
              method: 'POST',
              headers: new Headers([['Authorization', `Bearer ${token}`]]),
              signal: testContext.signal,
            },
          );

          // then
          assert.equal(response.status, 403);
        });
      });
    });
  },
);
