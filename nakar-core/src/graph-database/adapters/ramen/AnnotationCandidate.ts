import type { Edge } from '../../data/Edge';

export interface AnnotationCandidate {
  nativeId: string;
  title: string;
  properties: Record<string, unknown>;
  incoming: Edge[];
  outgoing: Edge[];
}
