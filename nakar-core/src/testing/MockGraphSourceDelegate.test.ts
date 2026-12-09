import { TestHarness } from './TestHarness.test';
import { mock } from 'node:test';
import { DatabaseGraphSource } from '../database/DatabaseGraphSource';
import type { QueryResult } from '../database/QueryResult';
import type { GraphRequest } from '../database/GraphRequest';
import type {
  CypherRow,
  GraphSourceDelegate,
  SparqlBinding,
} from '../database/GraphSourceDelegate';
import type { Quad } from '@rdfjs/types';

export class MockGraphSourceDelegate implements GraphSourceDelegate {
  public calls: {
    sourceId: string;

    request: GraphRequest;
  }[] = [];

  public response: QueryResult = TestHarness.result();

  public handler: (() => Promise<QueryResult>) | null = null;

  public execute(
    sourceId: string,
    request: GraphRequest,
  ): Promise<QueryResult> {
    this.calls.push({ sourceId, request: structuredClone(request) });
    return this.handler === null
      ? Promise.resolve(structuredClone(this.response))
      : this.handler();
  }

  public executeCypher(): Promise<AsyncIterable<CypherRow>> {
    return Promise.reject(
      new Error('Use a real query delegate for adapter tests.'),
    );
  }

  public executeSparqlGraph(): Promise<AsyncIterable<Quad>> {
    return Promise.reject(
      new Error('Use a real query delegate for adapter tests.'),
    );
  }

  public executeSparqlBindings(): Promise<AsyncIterable<SparqlBinding>> {
    return Promise.reject(
      new Error('Use a real query delegate for adapter tests.'),
    );
  }
}

// Keep canvas-action tests at the normalized graph boundary.
const execute: typeof DatabaseGraphSource.execute =
  DatabaseGraphSource.execute.bind(DatabaseGraphSource);
mock.method(
  DatabaseGraphSource,
  'execute',
  (...args: Parameters<typeof execute>): Promise<QueryResult> => {
    const [source, request, queries]: Parameters<typeof execute> = args;
    return queries instanceof MockGraphSourceDelegate
      ? queries.execute(source.id, request)
      : execute(...args);
  },
);
