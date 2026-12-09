import type { Quad, Term } from '@rdfjs/types';

/** Raw results before database-specific processing by the canvas adapter. */
export type CypherRow = Readonly<Record<string, unknown>>;
export type SparqlBinding = Readonly<Record<string, Term | undefined>>;

/** Runs final queries against a configured source. The host owns connections and credentials. */
export interface GraphSourceDelegate {
  executeCypher(
    sourceId: string,
    query: string,
    parameters: Readonly<Record<string, unknown>>,
  ): Promise<AsyncIterable<CypherRow>>;

  executeSparqlGraph(
    sourceId: string,
    query: string,
  ): Promise<AsyncIterable<Quad>>;

  executeSparqlBindings(
    sourceId: string,
    query: string,
  ): Promise<AsyncIterable<SparqlBinding>>;
}
