import type { BindingsStream } from '@comunica/types';
import type { Quad } from '@rdfjs/types';
import type { AsyncIterator } from 'asynciterator';

/** Executes queries against a SPARQL endpoint. */
export interface SparqlDelegate {
  /** Executes a query that returns RDF quads. */
  queryQuads(endpoint: URL, query: string): Promise<AsyncIterator<Quad>>;

  /** Executes a query that returns variable bindings. */
  queryBindings(endpoint: URL, query: string): Promise<BindingsStream>;
}
