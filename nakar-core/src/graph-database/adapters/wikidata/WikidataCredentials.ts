import type { SparqlCredentials } from 'nakar-core/graph-database';

/** SPARQL connection parameters and the preferred language for Wikidata labels. */
export interface WikidataCredentials extends SparqlCredentials {
  language: string | null;
}
