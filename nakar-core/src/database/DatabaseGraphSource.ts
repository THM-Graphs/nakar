import { match } from 'ts-pattern';
import type { DatabaseAdapter } from './DatabaseAdapter';
import type { DatabaseSource } from './DatabaseSource';
import type { NodeData } from '../graph/NodeData';
import type { QueryResult } from './QueryResult';
import type { RandomDelegate } from '../runtime/RandomDelegate';
import type { GraphRequest } from './GraphRequest';
import type { GraphSourceDelegate } from './GraphSourceDelegate';
import { InvalidDataError } from '../error/InvalidDataError';
import { Neo4jAdapter } from '../cypher/Neo4jAdapter';
import { RamenAdapter } from '../ramen/RamenAdapter';
import { SparqlAdapter } from '../sparql/SparqlAdapter';
import { WikidataAdapter } from '../wikidata/WikidataAdapter';
import { applyNodeLinks } from './NodeLinks';

export class DatabaseGraphSource {
  public static async execute(
    source: DatabaseSource,
    request: GraphRequest,
    queries: GraphSourceDelegate,
    random: RandomDelegate,
  ): Promise<QueryResult> {
    if (request.type === 'query' && request.query.sourceId !== source.id) {
      throw new InvalidDataError(
        'The query belongs to a different graph source.',
      );
    }
    const adapter: DatabaseAdapter = this.forSource(source, queries, random);
    const result: QueryResult = await adapter.execute(request);
    applyNodeLinks(result.nodes, source.nodeConfigurations ?? []);
    return result;
  }

  public static async search(
    source: DatabaseSource,
    term: string,
    queries: GraphSourceDelegate,
    random: RandomDelegate,
  ): Promise<NodeData[]> {
    const nodes: NodeData[] = await this.forSource(
      source,
      queries,
      random,
    ).search(term);
    applyNodeLinks(nodes, source.nodeConfigurations ?? []);
    return nodes;
  }

  public static forSource(
    source: DatabaseSource,
    queries: GraphSourceDelegate,
    random: RandomDelegate,
  ): DatabaseAdapter {
    return match(source.type)
      .returnType<DatabaseAdapter>()
      .with(
        'neo4j',
        (): DatabaseAdapter => new Neo4jAdapter(source, queries, random),
      )
      .with(
        'ramen',
        (): DatabaseAdapter => new RamenAdapter(source, queries, random),
      )
      .with(
        'sparql',
        (): DatabaseAdapter => new SparqlAdapter(source, queries, random),
      )
      .with(
        'wikidata',
        (): DatabaseAdapter => new WikidataAdapter(source, queries, random),
      )
      .exhaustive((): never => {
        throw new InvalidDataError('Unsupported database type.');
      });
  }
}
