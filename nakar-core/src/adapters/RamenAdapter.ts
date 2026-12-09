import { SMap } from '../internal/map/Map';
import { SSet } from '../internal/set/Set';
import type { EdgeData } from '../data/EdgeData';
import type { NodeData } from '../data/NodeData';
import type { QueryResult } from '../data/QueryResult';
import type { GraphRequest } from '../delegates/GraphRequest';
import { Neo4jAdapter } from './Neo4jAdapter';

interface Annotation {
  node: NodeData;
  title: string;
  incoming: EdgeData[];
  outgoing: EdgeData[];
}

export class RamenAdapter extends Neo4jAdapter {
  public override async execute(request: GraphRequest): Promise<QueryResult> {
    if (request.type === 'relationships') {
      return await this._loadRelationships(request.nativeIds);
    }
    const result: QueryResult = await super.execute(request);
    return request.type === 'query' && !request.query.isTableQuery
      ? this._collapse(result)
      : result;
  }

  private async _loadRelationships(ids: string[]): Promise<QueryResult> {
    const regularIds: string[] = [];
    const annotationIds: string[] = [];
    for (const id of ids) {
      if (id.startsWith('annotation_')) {
        annotationIds.push(id.slice('annotation_'.length));
      } else {
        regularIds.push(id);
      }
    }
    if (annotationIds.length === 0) {
      return await super.execute({
        type: 'relationships',
        nativeIds: regularIds,
      });
    }
    const annotations: QueryResult = this._collapse(
      await this._executeQuery({
        text: `MATCH (a)-[l:HAS_ANNOTATION]->(n:Annotation)-[r:REFERS_TO]->(b)
WHERE elementId(n) IN $annotationIds RETURN a, l, n, r, b`,
        parameters: { annotationIds },
      }),
    );
    annotations.edges = annotations.edges.filter((edge: EdgeData): boolean =>
      ids.includes(edge.nativeId),
    );
    if (regularIds.length === 0) {
      return annotations;
    }
    const regular: QueryResult = await super.execute({
      type: 'relationships',
      nativeIds: regularIds,
    });
    return {
      ...annotations,
      edges: [...regular.edges, ...annotations.edges],
      limitReached: regular.limitReached || annotations.limitReached,
    };
  }

  private _collapse(result: QueryResult): QueryResult {
    if (
      this._source.type !== 'ramen' ||
      this._source.edgeTitleRules.length === 0
    ) {
      return result;
    }
    const rules: SMap<string, string> = new SMap<string, string>(
      this._source.edgeTitleRules.map(
        (
          rule: (typeof this._source.edgeTitleRules)[number],
        ): [string, string] => [
          rule.annotationType,
          rule.titleProperty == null || rule.titleProperty.trim().length === 0
            ? 'type'
            : rule.titleProperty,
        ],
      ),
    );
    const candidates: SMap<string, Annotation> = new SMap<string, Annotation>();
    const nodes: SMap<string, NodeData> = new SMap<string, NodeData>();
    for (const node of result.nodes) {
      nodes.set(node.nativeId, node);
      const annotationType: unknown = node.properties['type'];
      const key: string | undefined =
        typeof annotationType === 'string'
          ? rules.get(annotationType)
          : undefined;
      if (!node.labels.includes('Annotation') || key === undefined) {
        continue;
      }
      const title: unknown = node.properties[key];
      if (typeof title === 'string' && title.trim().length > 0) {
        candidates.set(node.nativeId, {
          node,
          title,
          incoming: [],
          outgoing: [],
        });
      }
    }

    for (const edge of result.edges) {
      if (edge.type === 'HAS_ANNOTATION') {
        candidates.get(edge.endNativeNodeId)?.incoming.push(edge);
      } else if (edge.type === 'REFERS_TO') {
        candidates.get(edge.startNativeNodeId)?.outgoing.push(edge);
      }
    }

    const endpoints: SSet<string> = new SSet<string>();
    const collapsed: SSet<string> = new SSet<string>();
    const virtualEdges: EdgeData[] = [];
    for (const [id, annotation] of candidates) {
      if (
        annotation.incoming.length !== 1 ||
        annotation.outgoing.length !== 1
      ) {
        continue;
      }
      const start: string = annotation.incoming[0].startNativeNodeId;
      const end: string = annotation.outgoing[0].endNativeNodeId;
      if (!nodes.has(start) || !nodes.has(end)) {
        continue;
      }
      collapsed.add(id);
      endpoints.add(start);
      endpoints.add(end);
      virtualEdges.push(
        this._edge('annotation_' + id, annotation.title, start, end, {
          ...annotation.node.properties,
        }),
      );
    }

    const removed: SSet<string> = collapsed.filter(
      (id: string): boolean => !endpoints.has(id),
    );
    const isOtherAnnotation = (id: string): boolean =>
      !collapsed.has(id) &&
      nodes.get(id)?.labels.includes('Annotation') === true;
    return {
      ...result,
      nodes: result.nodes.filter(
        (node: NodeData): boolean => !removed.has(node.nativeId),
      ),
      edges: result.edges
        .filter((edge: EdgeData): boolean => {
          const start: string = edge.startNativeNodeId;
          const end: string = edge.endNativeNodeId;
          return (
            !removed.has(start) &&
            !removed.has(end) &&
            ((!collapsed.has(start) && !collapsed.has(end)) ||
              isOtherAnnotation(start) ||
              isOtherAnnotation(end))
          );
        })
        .concat(virtualEdges),
    };
  }
}
