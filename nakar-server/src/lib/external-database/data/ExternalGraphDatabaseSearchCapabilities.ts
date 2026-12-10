import type { SMap } from 'nakar-core/map';
import type { SSet } from 'nakar-core/set';

export interface ExternalGraphDatabaseSearchCapabilities {
  canExactMatchNativeId: boolean;
  canExactMatchLabel: boolean;
  exactMatchNodeProperties: SMap<string, SSet<string>>;
  fuzzyMatchNodeProperties: SMap<string, SSet<string>>;
  special: SSet<string>;
}
