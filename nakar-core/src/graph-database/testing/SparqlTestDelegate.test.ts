import type { BindingsStream } from '@comunica/types';
import { BindingsFactory } from '@comunica/utils-bindings-factory';
import { ArrayIterator, type AsyncIterator } from 'asynciterator';
import type { Bindings, Quad, Term } from '@rdfjs/types';
import { DataFactory } from 'rdf-data-factory';
import {
  type Credentials,
  DatabaseType,
  type SparqlDelegate,
} from 'nakar-core/graph-database';

export class SparqlTestDelegate implements SparqlDelegate {
  public static readonly credentials: Credentials = {
    databaseType: DatabaseType.sparql,
    nakarId: 'sparql-test',
    nakarTitle: null,
    connectionUrl: 'https://sparql.example/query',
  };

  public readonly quadQueries: { endpoint: URL; query: string }[] = [];
  public readonly bindingQueries: { endpoint: URL; query: string }[] = [];
  private readonly _bindings: BindingsFactory = new BindingsFactory(
    new DataFactory(),
  );

  public constructor(
    private readonly _quads: (query: string) => Quad[],
    private readonly _rows: (query: string) => Record<string, Term>[],
  ) {}

  public async queryQuads(
    endpoint: URL,
    query: string,
  ): Promise<AsyncIterator<Quad>> {
    this.quadQueries.push({ endpoint: endpoint, query: query });
    return await Promise.resolve(new ArrayIterator(this._quads(query)));
  }

  public async queryBindings(
    endpoint: URL,
    query: string,
  ): Promise<BindingsStream> {
    this.bindingQueries.push({ endpoint: endpoint, query: query });
    return await Promise.resolve(
      new ArrayIterator(
        this._rows(query).map((row: Record<string, Term>): Bindings =>
          this._bindings.fromRecord(row),
        ),
      ),
    );
  }
}
