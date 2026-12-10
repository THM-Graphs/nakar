import { SMap } from 'nakar-core/map';
import { SSet } from 'nakar-core/set';
import type { Credentials } from '../../data/Credentials';
import { DatabaseType } from '../../data/DatabaseType';
import type { Node } from '../../data/Node';
import type { LimitConfig } from '../../data/LimitConfig';
import type { QueryResult } from '../../data/QueryResult';
import type { Edge } from '../../data/Edge';
import { Neo4jExternalDatabase } from '../neo4j/Neo4jExternalDatabase';
import type { QueryArgument } from '../../data/QueryArgument';
import type { AnnotationCandidate } from './AnnotationCandidate';

export class RamenExternalDatabase extends Neo4jExternalDatabase {
  public override async executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
  ): Promise<QueryResult> {
    if (credentials.databaseType !== DatabaseType.ramen) {
      throw new Error('Ramen credentials are required.');
    }
    const result: QueryResult = await super.executeQuery(
      credentials,
      query,
      queryArguments,
      limitConfig,
    );
    if (!limitConfig.shouldCollectGraphElements()) {
      return result;
    }

    const titleProperties: SMap<string, string> = new SMap<string, string>();
    for (const rule of credentials.ramenEdgeConfig) {
      const titleProperty: string | null = rule.titleProperty;
      titleProperties.set(
        rule.annotationType,
        titleProperty == null || titleProperty.trim().length === 0
          ? 'type'
          : titleProperty,
      );
    }
    if (titleProperties.size > 0) {
      this._collapseAnnotations(result, credentials, titleProperties);
    }
    return result;
  }

  private _collapseAnnotations(
    result: QueryResult,
    credentials: Credentials,
    titleProperties: SMap<string, string>,
  ): void {
    const candidates: SMap<string, AnnotationCandidate> = new SMap<
      string,
      AnnotationCandidate
    >();
    for (const node of result.nodes.values()) {
      if (
        node.source.nakarId !== credentials.nakarId ||
        !node.labels.includes('Annotation')
      ) {
        continue;
      }
      const annotationType: unknown = node.properties['type'];
      const property: string | undefined =
        typeof annotationType === 'string'
          ? titleProperties.get(annotationType)
          : undefined;
      if (property === undefined) {
        continue;
      }
      const title: unknown = node.properties[property];
      if (typeof title === 'string' && title.trim().length > 0) {
        candidates.set(node.nativeId, {
          title: title,
          nativeId: node.nativeId,
          properties: node.properties,
          incoming: [],
          outgoing: [],
        });
      }
    }
    for (const relationship of result.relationships.values()) {
      if (relationship.type === 'HAS_ANNOTATION') {
        candidates.get(relationship.endNodeId)?.incoming.push(relationship);
      } else if (relationship.type === 'REFERS_TO') {
        candidates.get(relationship.startNodeId)?.outgoing.push(relationship);
      }
    }

    const endpoints: SSet<string> = new SSet<string>();
    const collapsed: SSet<string> = new SSet<string>();
    const edges: Edge[] = [];
    for (const [annotationId, candidate] of candidates) {
      if (candidate.incoming.length !== 1 || candidate.outgoing.length !== 1) {
        continue;
      }
      const incoming: Edge = candidate.incoming[0];
      const outgoing: Edge = candidate.outgoing[0];
      const start: Node | undefined = result.nodes.get(incoming.startNodeId);
      const end: Node | undefined = result.nodes.get(outgoing.endNodeId);
      if (
        start?.source.nakarId !== credentials.nakarId ||
        end?.source.nakarId !== credentials.nakarId ||
        incoming.source.nakarId !== credentials.nakarId ||
        outgoing.source.nakarId !== credentials.nakarId
      ) {
        continue;
      }

      collapsed.add(annotationId);
      endpoints.add(start.nativeId);
      endpoints.add(end.nativeId);
      edges.push({
        nativeId: `annotation_${candidate.nativeId}`,
        type: candidate.title,
        startNodeId: start.nativeId,
        endNodeId: end.nativeId,
        properties: { ...candidate.properties },
        keys: new SSet(),
        source: credentials,
      });
    }

    const removed: SSet<string> = collapsed.filter(
      (nodeId: string): boolean => !endpoints.has(nodeId),
    );
    for (const nodeId of removed) {
      result.nodes.delete(nodeId);
    }

    // Keep links between visible nodes when one is a non-qualifying annotation.
    const isNonQualifyingAnnotation = (nodeId: string): boolean =>
      !collapsed.has(nodeId) &&
      result.nodes.get(nodeId)?.labels.includes('Annotation') === true;

    for (const [id, relationship] of result.relationships) {
      const { startNodeId, endNodeId }: Edge = relationship;
      if (
        removed.has(startNodeId) ||
        removed.has(endNodeId) ||
        ((collapsed.has(startNodeId) || collapsed.has(endNodeId)) &&
          !isNonQualifyingAnnotation(startNodeId) &&
          !isNonQualifyingAnnotation(endNodeId))
      ) {
        result.relationships.delete(id);
      }
    }
    for (const edge of edges) {
      result.relationships.set(edge.nativeId, edge);
    }
  }
}
