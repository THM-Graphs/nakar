import { SMap } from 'nakar-core/map';
import type { ElementPosition } from './ElementPosition';
import type { Graph } from './Graph';

interface Entry {
  position: ElementPosition;
  locked: boolean;
}

export class PositionsCache {
  private constructor(public readonly nodes: SMap<string, Entry>) {}

  public static fromGraph(graph: Graph): PositionsCache {
    const result: SMap<string, Entry> = new SMap<string, Entry>();
    for (const node of graph.nodes.nodes) {
      result.set(node.id, {
        position: node.position.copy(),
        locked: node.locked,
      });
    }
    return new PositionsCache(result);
  }

  public applyToGraph(graph: Graph): void {
    for (const node of graph.nodes.nodes) {
      const foundcache: Entry | null = this.nodes.get(node.id) ?? null;
      if (foundcache) {
        node.position = foundcache.position.copy();
        node.locked = foundcache.locked;
      }
    }
  }
}
