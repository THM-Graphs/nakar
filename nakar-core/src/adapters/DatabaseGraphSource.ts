import { match } from 'ts-pattern';
import type { DatabaseAdapter } from './DatabaseAdapter';
import type { DatabaseSource } from '../data/DatabaseSource';
import type { NodeData } from '../data/NodeData';
import type { QueryResult } from '../data/QueryResult';
import type { CanvasRandomDelegate } from '../delegates/CanvasRandomDelegate';
import type { GraphRequest } from '../delegates/GraphRequest';
import type { GraphSourceDelegate } from '../delegates/GraphSourceDelegate';
import { InvalidDataError } from '../error/InvalidDataError';
import { Neo4jAdapter } from './Neo4jAdapter';
import { RamenAdapter } from './RamenAdapter';
import { SparqlAdapter } from './SparqlAdapter';
import { WikidataAdapter } from './WikidataAdapter';
import { applyNodeLinks } from './NodeLinks';

export class DatabaseGraphSource {
  public static async execute(
    source: DatabaseSource,
    request: GraphRequest,
    queries: GraphSourceDelegate,
    random: CanvasRandomDelegate,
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
    random: CanvasRandomDelegate,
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
    random: CanvasRandomDelegate,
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
