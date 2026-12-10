import type { SMap, SSet } from 'nakar-core';

export interface ExternalGraphDatabaseSearchCapabilities {
  canExactMatchNativeId: boolean;
  canExactMatchLabel: boolean;
  exactMatchNodeProperties: SMap<string, SSet<string>>;
  fuzzyMatchNodeProperties: SMap<string, SSet<string>>;
  special: SSet<string>;
}
