import type {
  DatabaseSearchCapabilities,
  ExpansionPreview,
  ExpansionPreviewEntry,
} from '../data/DatabaseSearch';
import type { Term } from '@rdfjs/types';
import toNT from '@rdfjs/to-ntriples';
import { SMap } from '../internal/map/Map';
import { SSet } from '../internal/set/Set';
import type { EdgeData } from '../data/EdgeData';
import type { NodeData } from '../data/NodeData';
import type { QueryResult } from '../data/QueryResult';
import type { GraphRequest } from '../delegates/GraphRequest';
import type { SparqlBinding } from '../delegates/GraphSourceDelegate';
import { SparqlAdapter } from './SparqlAdapter';

export class WikidataAdapter extends SparqlAdapter {
  public override async execute(request: GraphRequest): Promise<QueryResult> {
    const result: QueryResult = await super.execute(request);
    if (this._source.type !== 'wikidata') {
      return result;
    }
    const iris: SSet<string> = new SSet<string>();
    for (const element of [...result.nodes, ...result.edges]) {
      const term: unknown = element.properties['sparql'];
      if (
        element.properties['termType'] === 'NamedNode' &&
        typeof term === 'string'
      ) {
        iris.add(term);
      }
    }
    if (iris.size === 0) {
      return result;
    }
    const titles: SMap<string, string> = await this._titles(iris);
    for (const node of result.nodes) {
      if (node.properties['termType'] === 'NamedNode') {
        this._applyNodeTitle(node, titles);
      }
    }
    for (const edge of result.edges) {
      this._applyEdgeTitle(edge, titles);
    }
    return result;
  }

  public override async getSearchCapabilities(): Promise<DatabaseSearchCapabilities> {
    const capabilities: DatabaseSearchCapabilities =
      await super.getSearchCapabilities();
    capabilities.special.push('Q-ID');
    return capabilities;
  }

  public override async search(term: string): Promise<NodeData[]> {
    const id: string = term.trim();
    return await super.search(
      /^q[0-9]+$/iu.test(id)
        ? 'http://www.wikidata.org/entity/' + id.toUpperCase()
        : id,
    );
  }

  public override async expandNodePreview(
    nativeIds: readonly string[],
  ): Promise<ExpansionPreview> {
    const preview: ExpansionPreview = await super.expandNodePreview(nativeIds);
    const iris: SSet<string> = new SSet<string>(
      preview.relationships.map(
        (entry: ExpansionPreviewEntry): string => entry.id,
      ),
    );
    const titles: SMap<string, string> = await this._titles(iris);
    for (const entry of preview.relationships) {
      entry.title = titles.get(entry.id) ?? entry.title;
    }
    return preview;
  }

  private _applyNodeTitle(node: NodeData, titles: SMap<string, string>): void {
    const value: unknown = node.properties['value'];
    if (typeof value === 'string') {
      const qid: string | undefined = URL.parse(value)
        ?.pathname.split('/')
        .at(-1);
      if (qid !== undefined && qid !== '') {
        node.properties['qid'] = qid;
      }
    }
    const term: unknown = node.properties['sparql'];
    const label: string | undefined =
      typeof term === 'string' ? titles.get(term) : undefined;
    if (label !== undefined) {
      node.properties['label'] = label;
    }
  }

  private _applyEdgeTitle(edge: EdgeData, titles: SMap<string, string>): void {
    const term: unknown = edge.properties['sparql'];
    if (typeof term === 'string') {
      edge.type = titles.get(term) ?? edge.type;
    }
  }

  private async _titles(iris: SSet<string>): Promise<SMap<string, string>> {
    if (iris.size === 0 || this._source.type !== 'wikidata') {
      return new SMap<string, string>();
    }
    const configuredLanguage: string = this._source.language?.trim() ?? '';
    const language: string =
      configuredLanguage === '' ? 'en' : configuredLanguage;
    const rows: AsyncIterable<SparqlBinding> =
      await this._queries.executeSparqlBindings(
        this._source.id,
        `
SELECT ?input ?inputLabel ?lang
WHERE {
  VALUES ?input { ${iris.toArray().join(' ')} }
  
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
  
`,
      );
    const titles: SMap<string, string> = new SMap<string, string>();
    const ranks: SMap<string, number> = new SMap<string, number>();
    const priority: string[] = [language, 'mul', 'en'];
    for await (const row of rows) {
      const input: Term | undefined = row['input'];
      const label: Term | undefined = row['inputLabel'];
      if (input?.termType !== 'NamedNode' || label?.termType !== 'Literal') {
        continue;
      }
      const key: string = toNT(input);
      const rank: number = priority.indexOf(
        row['lang']?.value ?? label.language,
      );
      if (rank >= 0 && rank < (ranks.get(key) ?? Infinity)) {
        ranks.set(key, rank);
        titles.set(key, label.value);
      }
    }
    return titles;
  }
}
