export interface LinkNodeConfiguration {
  type: 'link';
  label: string | null;
  property: string | null;
  linkTemplate: string | null;
  urlEncode: boolean;
}

export interface ImageNodeConfiguration {
  type: 'image';
  label: string | null;
  property: string | null;
  linkTemplate: string | null;
  urlEncode: boolean;
  valueRegex: string | null;
}

/** Configures a link or image derived from a node property. */
export type NodeConfiguration = LinkNodeConfiguration | ImageNodeConfiguration;
