export interface NodeConfiguration {
  type: 'link' | 'image';
  label: string;
  property: string;
  linkTemplate: string;
  urlEncode?: boolean | null;
  valueRegex?: string | null;
}

export interface RamenEdgeTitleRule {
  annotationType: string;
  titleProperty?: string | null;
}

export interface DatabaseSourceBase {
  id: string;
  title?: string | null;
  nodeConfigurations?: readonly NodeConfiguration[];
}

export type DatabaseSource =
  | (DatabaseSourceBase & { type: 'neo4j' | 'sparql' })
  | (DatabaseSourceBase & {
      type: 'ramen';
      edgeTitleRules: readonly RamenEdgeTitleRule[];
    })
  | (DatabaseSourceBase & {
      type: 'wikidata';
      language?: string | null;
    });
