import { createHash, randomBytes } from 'crypto';
import {
  auth,
  driver as createDriver,
  session as sessionMode,
} from 'neo4j-driver';
import type {
  Driver,
  Record as Neo4jRecord,
  RecordShape,
  Session,
} from 'neo4j-driver';
import { SMap } from 'nakar-core/map';
import type {
  Neo4jCredentials,
  Neo4jDelegate,
} from 'nakar-core/graph-database';

/** Executes read queries using pooled Neo4j drivers and per-query sessions. */
export class Neo4jDefaultDelegate implements Neo4jDelegate {
  private readonly _driverPool: SMap<string, Driver> = new SMap<
    string,
    Driver
  >();
  private readonly _passwordHashSalt: string = randomBytes(16).toString('hex');

  /** Executes a read query and streams native records to the callback. */
  public async executeQuery(
    credentials: Neo4jCredentials,
    query: string,
    parameters: Record<string, unknown>,
    onRecord: (record: Neo4jRecord<RecordShape<string, unknown>>) => void,
  ): Promise<void> {
    const driver: Driver = this._getDriver(credentials);
    const session: Session = driver.session({
      defaultAccessMode: sessionMode.READ,
      database: credentials.database ?? undefined,
    });

    try {
      await new Promise<void>(
        (resolve: () => void, reject: (error: unknown) => void): void => {
          session
            .run<RecordShape<string, unknown>>(query, parameters, {
              timeout: 2 * 60000,
            })
            .subscribe({
              onNext: onRecord,
              onCompleted: resolve,
              onError: reject,
            });
        },
      );
    } finally {
      try {
        await session.close();
      } catch {
        // Preserve the query outcome if session cleanup fails.
      }
    }
  }

  /** Closes all pooled drivers. */
  public async shutdown(): Promise<void> {
    for (const driver of this._driverPool.values()) {
      try {
        await driver.close();
      } catch {
        // Continue closing the remaining drivers.
      }
    }
    this._driverPool.clear();
  }

  private _getDriver(credentials: Neo4jCredentials): Driver {
    const passwordHash: string = createHash('sha256')
      .update(this._passwordHashSalt)
      .update(credentials.password ?? '')
      .digest('hex');
    const key: string = `${credentials.connectionUrl}::${credentials.username ?? 'default'}::${passwordHash}`;
    let driver: Driver | undefined = this._driverPool.get(key);
    if (driver == null) {
      driver = createDriver(
        credentials.connectionUrl ?? '',
        auth.basic(credentials.username ?? '', credentials.password ?? ''),
      );
      this._driverPool.set(key, driver);
    }
    return driver;
  }
}
