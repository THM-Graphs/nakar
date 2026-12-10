import type { SSet } from 'nakar-core/set';
import type { Credentials } from 'nakar-core/graph-database';

export interface Node {
  readonly nativeId: string;
  readonly labels: string[];
  readonly properties: Record<string, unknown>;
  readonly keys: SSet<string>;
  readonly source: Credentials;
}
