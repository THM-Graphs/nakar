export interface DatabaseSearchCapabilities {
  canExactMatchNativeId: boolean;
  canExactMatchLabel: boolean;
  exactMatchNodeProperties: Record<string, string[]>;
  fuzzyMatchNodeProperties: Record<string, string[]>;
  special: string[];
}

export interface ExpansionPreviewEntry {
  id: string;
  title: string;
  count: number;
}

export interface ExpansionPreview {
  labels: ExpansionPreviewEntry[];
  relationships: ExpansionPreviewEntry[];
}
