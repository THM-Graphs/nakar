import { Node } from './Node';
import { Edge } from './Edge';
import { GraphMetaData } from './GraphMetaData';
import { z } from 'zod';
import { SMap } from 'nakar-core/map';
import type {
  PhysicalEdge,
  PhysicalGraph,
  PhysicalNode,
} from 'nakar-core/physics';
import { SSet } from 'nakar-core/set';
import type { Range } from 'nakar-core/range';
import { v4 as uuidv4 } from 'uuid';
import { NodeIndex } from './NodeIndex';
import { EdgeIndex } from './EdgeIndex';
import type { ViewSettings } from 'nakar-core/view-settings';
import { Note } from './Note';

export class Graph {
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    id: z.string(),
    nodes: z.array(Node.schema),
    edges: z.array(Edge.schema),
    metaData: GraphMetaData.schema,
    tableData: z.array(z.record(z.string(), z.unknown())),
    notes: z.array(Note.schema),
  });

  public readonly id: string;
  public readonly nodes: NodeIndex;
  public readonly edges: EdgeIndex;
  public readonly metaData: GraphMetaData;
  public notes: SMap<string, Note>;
  private _tableData: SMap<string, unknown>[];

  public constructor(data: {
    id: string;
    nodes: NodeIndex;
    edges: EdgeIndex;
    metaData: GraphMetaData;
    tableData: SMap<string, unknown>[];
    notes: SMap<string, Note>;
  }) {
    this.id = data.id;
    this.nodes = data.nodes;
    this.edges = data.edges;
    this.metaData = data.metaData;
    this._tableData = data.tableData;
    this.notes = data.notes;
  }

  public get size(): number {
    return this.nodes.size + this.edges.size;
  }

  public get tableData(): SMap<string, unknown>[] {
    return this._tableData;
  }

  public set tableData(newData: SMap<string, unknown>[]) {
    this._tableData = newData;
  }

  public static empty(): Graph {
    return new Graph({
      id: uuidv4(),
      nodes: new NodeIndex([]),
      edges: new EdgeIndex([]),
      metaData: GraphMetaData.empty(),
      tableData: [],
      notes: new SMap(),
    });
  }

  public static fromPlain(data: z.infer<typeof Graph.schema>): Graph {
    return new Graph({
      id: data.id,
      nodes: new NodeIndex(
        data.nodes.map((n: z.infer<typeof Node.schema>): Node =>
          Node.fromPlain(n),
        ),
      ),
      edges: new EdgeIndex(
        data.edges.map((e: z.infer<typeof Edge.schema>): Edge =>
          Edge.fromPlain(e),
        ),
      ),
      metaData: GraphMetaData.fromPlain(data.metaData),
      tableData: data.tableData.map(
        (td: Record<string, unknown>): SMap<string, unknown> =>
          SMap.fromRecord(td),
      ),
      notes: data.notes
        .map((n: z.infer<typeof Note.schema>): Note => Note.fromPlain(n))
        .reduce(
          (akku: SMap<string, Note>, next: Note): SMap<string, Note> =>
            akku.bySetting(next.id, next),
          new SMap(),
        ),
    });
  }

  public static fromUnknown(input: unknown): Graph {
    const data: z.infer<typeof Graph.schema> = Graph.schema.parse(input);
    return Graph.fromPlain(data);
  }

  public static fromUnknownOrEmpty(input: unknown): Graph {
    try {
      return Graph.fromUnknown(input);
    } catch {
      return Graph.empty();
    }
  }

  public toPlain(): z.infer<typeof Graph.schema> {
    return {
      id: this.id,
      nodes: this.nodes.nodes.toArrayBy(
        (n: Node): z.infer<typeof Node.schema> => n.toPlain(),
      ),
      edges: this.edges.edges.toArrayBy(
        (e: Edge): z.infer<typeof Edge.schema> => e.toPlain(),
      ),
      metaData: this.metaData.toPlain(),
      tableData: this._tableData.map(
        (td: SMap<string, unknown>): Record<string, unknown> => td.toRecord(),
      ),
      notes: this.notes
        .toValueArray()
        .map((n: Note): z.infer<typeof Note.schema> => n.toPlain()),
    };
  }

  public removeDanglingEdges(): number {
    let edgesRemoved: number = 0;
    for (const edge of this.edges.edges) {
      const isDangling: boolean = edge.isDangling(this);

      if (isDangling) {
        const didRemove: boolean = this.edges.remove(edge);
        if (didRemove) {
          edgesRemoved += 1;
        }
      }
    }

    return edgesRemoved;
  }

  public toPhysicalGraph(viewSettings: ViewSettings): PhysicalGraph {
    const nodes: Record<string, PhysicalNode> = {};
    const edges: Record<string, PhysicalEdge> = {};
    const degreeRange: Range = this.nodes.getNodeDegreeRange(this);

    for (const node of this.nodes.nodes) {
      nodes[node.id] = {
        id: node.id,
        radius: node.getRadius(viewSettings, degreeRange, this),
        positionX: node.position.x,
        positionY: node.position.y,
        locked: node.locked,
        velocityX: 0,
        velocityY: 0,
      };
    }

    for (const edge of this.edges.edges) {
      edges[edge.id] = {
        id: edge.id,
        startNodeId: edge.startNodeId,
        endNodeId: edge.endNodeId,
        edgeType: edge.type,
        title: edge.title,
      };
    }

    const result: PhysicalGraph = {
      nodes: nodes,
      edges: edges,
    };

    return result;
  }

  public applyPhysicalGraph(physicalGraph: PhysicalGraph): void {
    for (const node of Object.values(physicalGraph.nodes)) {
      if (node == null) {
        continue;
      }
      const foundNode: Node | null = this.nodes.get(node.id);
      if (foundNode == null) {
        // This can happen, if the graphs are out of sync for a short period of time.
        continue;
      }
      if (foundNode.locked) {
        continue;
      }
      foundNode.position.x = node.positionX;
      foundNode.position.y = node.positionY;
    }
  }

  public copy(): Graph {
    const copy: Graph = new Graph({
      id: uuidv4(),
      nodes: this.nodes.copy(),
      edges: this.edges.copy(),
      metaData: this.metaData.copy(),
      tableData: this._tableData.map(
        (e: SMap<string, unknown>): SMap<string, unknown> => e.copy(),
      ),
      notes: this.notes.map((n: Note): Note => n.copy()),
    });

    return copy;
  }

  public getNeighborsOfNode(node: Node): SSet<Node> {
    const result: SMap<string, Node> = new SMap<string, Node>();
    for (const outgoingEdge of this.edges.getByStartNodeId(node.id)) {
      const outgoindNode: Node | null = this.nodes.get(outgoingEdge.endNodeId);
      if (outgoindNode != null) {
        result.set(outgoindNode.id, outgoindNode);
      }
    }
    for (const incomingEdge of this.edges.getByEndNodeId(node.id)) {
      const incomingNode: Node | null = this.nodes.get(
        incomingEdge.startNodeId,
      );
      if (incomingNode != null) {
        result.set(incomingNode.id, incomingNode);
      }
    }
    return new SSet(result.values());
  }

  /** This method will return siblings, but only if all siblings the exact same neighbors and have the same label and source */
  public getClusterBuddiesOfNode(node: Node, label: string): SSet<Node> {
    const neighbors: SSet<Node> = this.getNeighborsOfNode(node);

    const clusterBuddies: SSet<Node> = neighbors
      .reduce(
        (akku: SSet<Node>, next: Node): SSet<Node> =>
          akku.byMerging(this.getNeighborsOfNode(next)),
        new SSet(),
      )
      .filter(
        (n: Node): boolean =>
          n.labels.includes(label) &&
          n.sourceId === node.sourceId &&
          this.getNeighborsOfNode(n).isEqual(neighbors),
      );

    return clusterBuddies;
  }
}
