import { Edge } from '../graph/Edge';
import type { EdgeData } from '../graph/EdgeData';
import type { NodeData } from '../graph/NodeData';
import type { RenderedEdgeData } from '../graph/RenderedEdgeData';
import type { RenderedEdgeTypeData } from '../graph/RenderedEdgeTypeData';
import type { RenderedNodeData } from '../graph/RenderedNodeData';
import { SMap } from '../map/Map';
import { SSet } from '../set/Set';
import { CanvasViewSettings } from '../view-settings/CanvasViewSettings';
import type { EdgeSettings } from '../view-settings/EdgeSettings';
import type { CanvasData } from './CanvasData';
import type { RenderedCanvasData } from './RenderedCanvasData';
import type { RenderedLabelData } from './RenderedLabelData';

interface EdgeCounts {
  degree: number;
  byType: SMap<string, number>;
}

interface DirectedEdgeCounts {
  incoming: SMap<string, EdgeCounts>;
  outgoing: SMap<string, EdgeCounts>;
}

interface ParallelEdges {
  forward: RenderedEdgeData[];
  reverse: RenderedEdgeData[];
}

interface LabelCounts {
  count: number;
  sources: SMap<string, string | null>;
}

/** Derives presentation values from a detached canvas snapshot. */
export class RenderedCanvas {
  public constructor(private readonly _data: CanvasData) {}

  public toData(): RenderedCanvasData {
    const settings: CanvasViewSettings = new CanvasViewSettings(
      structuredClone(this._data.viewSettings),
    );
    const counts: DirectedEdgeCounts = {
      incoming: new SMap<string, EdgeCounts>(),
      outgoing: new SMap<string, EdgeCounts>(),
    };
    const edges: RenderedEdgeData[] = this._renderEdges(settings, counts);
    const labels: RenderedLabelData[] = this._renderLabels(settings);
    const nodes: RenderedNodeData[] = this._renderNodes(settings, counts);
    return {
      ...this._data,
      graph: { ...this._data.graph, nodes, edges, labels },
    };
  }

  private _renderEdges(
    settings: CanvasViewSettings,
    counts: DirectedEdgeCounts,
  ): RenderedEdgeData[] {
    let minimumEdgeSize: number = Infinity;
    let maximumEdgeSize: number = 0;
    for (const edge of this._data.graph.edges) {
      const size: number = new Edge(edge).representationCount();
      minimumEdgeSize = Math.min(minimumEdgeSize, size);
      maximumEdgeSize = Math.max(maximumEdgeSize, size);
      this._countEdge(counts.outgoing, edge.startNodeId, edge.type, size);
      this._countEdge(counts.incoming, edge.endNodeId, edge.type, size);
    }

    const edges: RenderedEdgeData[] = this._data.graph.edges.map(
      (edge: EdgeData): RenderedEdgeData => {
        const edgeSettings: EdgeSettings = settings.edge(edge.type);
        return {
          ...edge,
          width: settings.edgeWidth(edge, minimumEdgeSize, maximumEdgeSize),
          colorIndex: edgeSettings.customColor ? edgeSettings.colorIndex : null,
          isLoop: edge.startNodeId === edge.endNodeId,
          parallelCount: 0,
          parallelIndex: 0,
          isCluster: edge.compressed.length > 0,
          clusterSize: edge.compressed.length,
        };
      },
    );
    this._setParallelIndices(edges);
    return edges;
  }

  private _setParallelIndices(edges: RenderedEdgeData[]): void {
    const groups: SMap<string, ParallelEdges> = new SMap<
      string,
      ParallelEdges
    >();
    for (const edge of edges) {
      const { startNodeId, endNodeId }: EdgeData = edge;
      const order: number = startNodeId.localeCompare(endNodeId);
      const forward: boolean =
        order < 0 || (order === 0 && startNodeId <= endNodeId);
      const key: string = JSON.stringify(
        forward ? [startNodeId, endNodeId] : [endNodeId, startNodeId],
      );
      const group: ParallelEdges = groups.get(key) ?? {
        forward: [],
        reverse: [],
      };
      (forward ? group.forward : group.reverse).push(edge);
      groups.set(key, group);
    }

    for (const group of groups.values()) {
      const ordered: RenderedEdgeData[] = [...group.forward, ...group.reverse];
      for (const [index, edge] of ordered.entries()) {
        edge.parallelCount = ordered.length;
        if (edge.isLoop) {
          edge.parallelIndex = index;
          continue;
        }
        const offset: number = index + Number(ordered.length % 2 === 0);
        const direction: number = index < group.forward.length ? 1 : -1;
        edge.parallelIndex =
          offset === 0
            ? 0
            : offset * (index % 2 === 0 ? direction : -direction);
      }
    }
  }

  private _renderLabels(settings: CanvasViewSettings): RenderedLabelData[] {
    const byLabel: SMap<string, LabelCounts> = new SMap<string, LabelCounts>();
    for (const node of this._data.graph.nodes) {
      for (const label of new SSet<string>(node.labels)) {
        const counts: LabelCounts = byLabel.get(label) ?? {
          count: 0,
          sources: new SMap<string, string | null>(),
        };
        counts.count += 1;
        counts.sources.set(
          node.sourceId,
          node.sourceTitle ?? counts.sources.get(node.sourceId) ?? null,
        );
        byLabel.set(label, counts);
      }
    }

    return byLabel
      .toArray()
      .sort(
        (left: [string, LabelCounts], right: [string, LabelCounts]): number =>
          left[0].localeCompare(right[0]),
      )
      .map(([label, counts]: [string, LabelCounts]): RenderedLabelData => ({
        label,
        count: counts.count,
        colorIndex: settings.label(label).colorIndex,
        sources: counts.sources
          .toArray()
          .map(
            ([id, title]: [
              string,
              string | null,
            ]): RenderedLabelData['sources'][number] => ({
              id,
              title,
            }),
          ),
      }));
  }

  private _renderNodes(
    settings: CanvasViewSettings,
    counts: DirectedEdgeCounts,
  ): RenderedNodeData[] {
    let minimumDegree: number = Infinity;
    let maximumDegree: number = 0;
    for (const node of this._data.graph.nodes) {
      const degree: number =
        (counts.incoming.get(node.id)?.degree ?? 0) +
        (counts.outgoing.get(node.id)?.degree ?? 0);
      minimumDegree = Math.min(minimumDegree, degree);
      maximumDegree = Math.max(maximumDegree, degree);
    }

    return this._data.graph.nodes.map((node: NodeData): RenderedNodeData => {
      const incoming: EdgeCounts | undefined = counts.incoming.get(node.id);
      const outgoing: EdgeCounts | undefined = counts.outgoing.get(node.id);
      const inDegree: number = incoming?.degree ?? 0;
      const outDegree: number = outgoing?.degree ?? 0;
      const degree: number = inDegree + outDegree;
      return {
        ...node,
        title: settings.title(node),
        radius: settings.radius(node, degree, minimumDegree, maximumDegree),
        inDegree,
        outDegree,
        degree,
        isCluster: node.compressed.length > 0,
        clusterSize: node.compressed.length,
        incomingEdges: this._summarizeEdges(incoming),
        outgoingEdges: this._summarizeEdges(outgoing),
      };
    });
  }

  private _countEdge(
    byNode: SMap<string, EdgeCounts>,
    nodeId: string,
    type: string,
    count: number,
  ): void {
    const counts: EdgeCounts = byNode.get(nodeId) ?? {
      degree: 0,
      byType: new SMap<string, number>(),
    };
    counts.degree += count;
    counts.byType.set(type, (counts.byType.get(type) ?? 0) + count);
    byNode.set(nodeId, counts);
  }

  private _summarizeEdges(
    counts: EdgeCounts | undefined,
  ): RenderedEdgeTypeData[] {
    return (
      counts?.byType
        .toArray()
        .map(([type, count]: [string, number]): RenderedEdgeTypeData => ({
          type,
          count,
          percentage: count / counts.degree,
        }))
        .sort(
          (left: RenderedEdgeTypeData, right: RenderedEdgeTypeData): number =>
            right.count - left.count,
        ) ?? []
    );
  }
}
