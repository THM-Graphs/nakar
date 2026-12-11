import { SSet } from 'nakar-core/set';
import { SMap } from 'nakar-core/map';
import {
  type Credentials,
  type Configuration,
  DatabaseType,
  type Edge,
  type ExpandNodePreviewResult,
  type ExpandNodePreviewResultEntry,
  LimitConfig,
  type Node,
  type QueryArgument,
  type QueryResult,
  type SearchCapabilities,
  SparqlAdapter,
} from 'nakar-core/graph-database';
import type { BindingsStream } from '@comunica/types';
import type { Term } from '@rdfjs/types';
import toNT from '@rdfjs/to-ntriples';

export class WikidataAdapter extends SparqlAdapter {
  public override async executeQuery(
    credentials: Credentials,
    query: string,
    queryArguments: QueryArgument[],
    limitConfig: LimitConfig,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    const result: QueryResult = await super._executeQuery(
      credentials,
      query,
      queryArguments,
      limitConfig,
    );
    await this._applyTitleToQueryResult(result, credentials, configuration);
    return result;
  }

  public override async loadConnectingRelationships(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    const result: QueryResult = await super._loadConnectingRelationships(
      credentials,
      nodeIds,
    );
    await this._applyTitleToQueryResult(result, credentials, configuration);
    return result;
  }

  public override async expandNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    limit: {
      relationships: SSet<string>;
      labels: SSet<string>;
    } | null,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    const result: QueryResult = await super._expandNode(
      credentials,
      nodeIds,
      limit,
    );
    await this._applyTitleToQueryResult(result, credentials, configuration);
    return result;
  }

  public override async expandNodePreview(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<ExpandNodePreviewResult> {
    const result: ExpandNodePreviewResult = await super._expandNodePreview(
      credentials,
      nodeIds,
    );
    const nodeUrisToResolveTitle: SSet<string> = new SSet<string>(
      result.relationships.map(
        (r: ExpandNodePreviewResultEntry): string => r.identificator,
      ),
    );
    const resolvedTitles: SMap<string, string> = await this._resolveNodeTitles(
      nodeUrisToResolveTitle,
      credentials,
      configuration,
    );
    for (const entry of result.relationships) {
      const title: string | null =
        resolvedTitles.get(entry.identificator) ?? null;
      if (title != null) {
        entry.title = title;
      }
    }

    return result;
  }

  public override async getSearchCapabilities(): Promise<SearchCapabilities> {
    const base: SearchCapabilities = await super._getSearchCapabilities();
    base.special.add('Q-ID');
    return base;
  }

  public override async search(
    credentials: Credentials,
    searchTerm: string,
    configuration?: Configuration,
  ): Promise<Node[]> {
    let url: URL | null = null;
    try {
      url = new URL(searchTerm);
    } catch {
      /* ok */
    }

    const bindingsStream: BindingsStream = await super._runGenericSparqlQuery(
      credentials,
      `
SELECT ?node
WHERE {
  VALUES ?node { ${url == null ? '' : '<' + url.toString() + '>'} <http://www.wikidata.org/entity/${encodeURIComponent(searchTerm)}>  }
  {
    ?node ?p ?o .
  }
  UNION
  {
    ?s ?p ?node .
  }
}
LIMIT 1
      `,
    );

    const nodes: SMap<string, Node> = new SMap<string, Node>();

    for (const line of await bindingsStream.toArray({
      limit: LimitConfig.maximalPreviewElements,
    })) {
      const node: Term | null = line.get('node') ?? null;
      if (node == null) {
        continue;
      }
      this._collectNode(node, null, nodes, credentials);
    }

    const result: Node[] = nodes.toValueArray();

    await this._applyNodeTitlesToElementArray(
      result,
      credentials,
      configuration,
    );

    return result;
  }

  public override async findNodeByNativeId(
    credentials: Credentials,
    nativeNodeId: string,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    const result: QueryResult = await super._findNodeByNativeId(
      credentials,
      nativeNodeId,
    );
    await this._applyTitleToQueryResult(result, credentials, configuration);
    return result;
  }

  public override async expandClusterNode(
    credentials: Credentials,
    nodeIds: SSet<string>,
    neighbors: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    const result: QueryResult = await super._expandClusterNode(
      credentials,
      nodeIds,
      neighbors,
    );
    await this._applyTitleToQueryResult(result, credentials, configuration);
    return result;
  }

  public override async findRelationshipsByIds(
    credentials: Credentials,
    relationshipIds: string[],
    configuration?: Configuration,
  ): Promise<QueryResult> {
    const result: QueryResult = await super._findRelationshipsByIds(
      credentials,
      relationshipIds,
    );
    await this._applyTitleToQueryResult(result, credentials, configuration);
    return result;
  }

  public override async findShortestPath(
    credentials: Credentials,
    nodeIds: SSet<string>,
    configuration?: Configuration,
  ): Promise<QueryResult> {
    const result: QueryResult = await super._findShortestPath(
      credentials,
      nodeIds,
    );
    await this._applyTitleToQueryResult(result, credentials, configuration);
    return result;
  }

  protected override _collectNode(
    quadElement: Term,
    key: 'Subject' | 'Object' | null,
    nodes: SMap<string, Node>,
    credentials: Credentials,
  ): Node {
    const node: Node = super._collectNode(quadElement, key, nodes, credentials);
    const url: URL | null = URL.parse(node.nativeId.slice(1, -1));
    const qid: string | undefined = url?.pathname.split('/').at(-1);
    if (qid != null && qid.length > 0) {
      node.properties['qid'] = qid;
    }
    return node;
  }

  private async _resolveNodeTitles(
    nodeUris: SSet<string>,
    credentials: Credentials,
    configuration: Configuration | undefined,
  ): Promise<SMap<string, string>> {
    if (nodeUris.size === 0) {
      return new SMap();
    }

    const language: string =
      configuration?.databaseType === DatabaseType.wikidata
        ? (configuration.wikidataLanguage?.trim() ?? 'en')
        : 'en';

    const bindingsStream: BindingsStream = await super._runGenericSparqlQuery(
      credentials,
      `
SELECT ?input ?inputLabel
WHERE {
  VALUES ?input { ${nodeUris.toArray().join(' ')} }
  
  {
    ?input <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(?label AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#claim> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Claim)") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#directClaim> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, "") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#directClaimNormalized> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Normalized)") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#statementProperty> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Statement Property)") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#statementValueNormalized> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Statement Value Normalized)") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#reference> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Reference)") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#referenceValue> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Reference Value)") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#qualifier> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Qualifier)") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#qualifierValue> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Qualifier Value)") AS ?inputLabel)
  }
  UNION {
    ?intermediateEntity <http://wikiba.se/ontology#statementValue> ?input .
    ?intermediateEntity <http://www.w3.org/2000/01/rdf-schema#label> ?label .
    BIND(CONCAT(?label, " (Statement Value)") AS ?inputLabel)
  }
  
  FILTER(LANG(?label) IN (${JSON.stringify(language)}, "mul", "en"))
  BIND(LANG(?label) AS ?lang)
}
  
ORDER BY DESC (
  IF(LANG(?label) = ${JSON.stringify(language)}, 1,
    IF(LANG(?label) = "mul", 2,
      IF(LANG(?label) = "en", 3, 4)
    )
  )
)
    `,
    );

    const result: SMap<string, string> = new SMap<string, string>();

    for await (const entry of bindingsStream) {
      const uriTerm: Term | null = entry.get('input') ?? null;
      const uri: string | null = uriTerm == null ? null : toNT(uriTerm);
      const title: string | null = entry.get('inputLabel')?.value ?? null;
      if (uri != null && title != null) {
        result.set(uri, title);
      }
    }

    return result;
  }

  private async _applyTitleToQueryResult(
    result: QueryResult,
    credentials: Credentials,
    configuration: Configuration | undefined,
  ): Promise<void> {
    await this._applyNodeTitlesToElementArray(
      [...result.nodes.toValueArray(), ...result.relationships.toValueArray()],
      credentials,
      configuration,
    );
  }

  private async _applyNodeTitlesToElementArray(
    nodes: (Node | Edge)[],
    credentials: Credentials,
    configuration: Configuration | undefined,
  ): Promise<void> {
    const resolvedNodeTitles: SMap<string, string> =
      await this._resolveNodeTitles(
        new SSet(
          nodes.reduce<string[]>((akku: string[], n: Node | Edge): string[] => {
            if (typeof n.properties['sparql'] === 'string') {
              akku.push(n.properties['sparql']);
              return akku;
            } else {
              return akku;
            }
          }, []),
        ),
        credentials,
        configuration,
      );
    for (const entry of nodes) {
      const key: string | null =
        typeof entry.properties['sparql'] === 'string'
          ? entry.properties['sparql']
          : null;
      if (key == null) {
        continue;
      }
      const title: string | null = resolvedNodeTitles.get(key) ?? null;
      if (title != null) {
        if ('type' in entry) {
          // Relationship
          entry.type = title;
        } else {
          // Node
          entry.properties['label'] = title;
        }
      }
    }
  }
}
