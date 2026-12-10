import { QueryEngine } from '@comunica/query-sparql';
import type { BindingsStream } from '@comunica/types';
import type { Quad } from '@rdfjs/types';
import type { AsyncIterator } from 'asynciterator';
import type { SparqlDelegate } from 'nakar-core/graph-database';

/** Executes SPARQL queries using a lazily created Comunica engine. */
export class SparqlDefaultDelegate implements SparqlDelegate {
  private _queryEngine: QueryEngine | null = null;

  /** Executes a query that returns RDF quads. */
  public async queryQuads(
    endpoint: URL,
    query: string,
  ): Promise<AsyncIterator<Quad>> {
    this._queryEngine ??= new QueryEngine();
    return await this._queryEngine.queryQuads(query, {
      sources: [{ type: 'sparql', value: endpoint.toString() }],
    });
  }

  /** Executes a query that returns variable bindings. */
  public async queryBindings(
    endpoint: URL,
    query: string,
  ): Promise<BindingsStream> {
    this._queryEngine ??= new QueryEngine();
    return await this._queryEngine.queryBindings(query, {
      sources: [{ type: 'sparql', value: endpoint.toString() }],
    });
  }
}
