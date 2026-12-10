import type { Edge } from 'nakar-core/graph-database';

export interface AnnotationCandidate {
  nativeId: string;
  title: string;
  properties: Record<string, unknown>;
  incoming: Edge[];
  outgoing: Edge[];
}
