import type { SSet } from 'nakar-core/set';
import type { Credentials } from './Credentials';

export interface Edge {
  nativeId: string;
  type: string;
  startNodeId: string;
  endNodeId: string;
  properties: Record<string, unknown>;
  keys: SSet<string>;
  source: Credentials;
}
