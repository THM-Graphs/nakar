import { SMap } from 'nakar-core/map';
import type { Node } from './Node';
import type { Edge } from './Edge';

export class QueryResult {
  public constructor(
    public readonly nodes: SMap<string, Node>,
    public readonly relationships: SMap<string, Edge>,
    public readonly tableData: SMap<string, unknown>[],
    private readonly _limitReached: boolean,
  ) {}

  public get limitReached(): boolean {
    return this._limitReached;
  }

  public get size(): number {
    return this.nodes.size + this.relationships.size + this.tableData.length;
  }

  public static empty(): QueryResult {
    return new QueryResult(new SMap(), new SMap(), [], false);
  }
}
