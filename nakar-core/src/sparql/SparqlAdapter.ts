import type {
  DatabaseSearchCapabilities,
  ExpansionPreview,
  ExpansionPreviewEntry,
} from '../database/DatabaseSearch';
import { match } from 'ts-pattern';
import type { Quad, Term } from '@rdfjs/types';
import toNT from '@rdfjs/to-ntriples';
import { IriValidationStrategy, validateIri } from 'validate-iri';
import { SMap } from '../map/Map';
import { SSet } from '../set/Set';
import type { EdgeData } from '../graph/EdgeData';
import type { NodeData } from '../graph/NodeData';
import type { PropertyValue } from '../graph/PropertyValue';
import type { QueryResult } from '../database/QueryResult';
import type { GraphRequest } from '../database/GraphRequest';
import type { SparqlBinding } from '../database/GraphSourceDelegate';
import { InvalidDataError } from '../error/InvalidDataError';
import {
  DatabaseAdapter,
  graphLimit,
  previewLimit,
} from '../database/DatabaseAdapter';

export interface SparqlQuery {
  text: string;
  limit?: number;
}

export class SparqlAdapter extends DatabaseAdapter {
  public override async execute(request: GraphRequest): Promise<QueryResult> {
    if (request.type === 'query') {
      const query: string = this._applyArguments(request);
      return request.query.isTableQuery
        ? await this._table(query)
        : await this._graph({ text: query });
    }
    if (
      request.type === 'node' &&
      request.nativeIds.length === 1 &&
      request.nativeIds[0].startsWith('_:')
    ) {
      return { nodes: [], edges: [], table: [], limitReached: false };
    }
    const result: QueryResult = await this._graph(this._query(request));
    if (request.type === 'node') {
      result.nodes = result.nodes.filter(
        (node: NodeData): boolean => node.nativeId === request.nativeIds[0],
      );
      result.edges = [];
    }
    return result;
  }

  public override getSearchCapabilities(): Promise<DatabaseSearchCapabilities> {
    return Promise.resolve({
      canExactMatchNativeId: true,
      canExactMatchLabel: false,
      exactMatchNodeProperties: {},
      fuzzyMatchNodeProperties: {},
      special: [],
    });
  }

  public override async search(term: string): Promise<NodeData[]> {
    const input: string = term.trim();
    const candidate: string =
      input.startsWith('<') && input.endsWith('>') ? input.slice(1, -1) : input;
    if (
      validateIri(candidate, IriValidationStrategy.Strict) != null ||
      /[<>]/u.test(candidate)
    ) {
      return [];
    }
    const result: QueryResult = await this.execute({
      type: 'node',
      nativeIds: [this._iri(candidate)],
    });
    return result.nodes;
  }

  public override async expandNodePreview(
    nativeIds: readonly string[],
  ): Promise<ExpansionPreview> {
    const values: string = this._values(nativeIds);
    const preview: ExpansionPreview = { labels: [], relationships: [] };
    if (values === '') {
      return preview;
    }
    const where: string = `VALUES ?node { ${values} }
{ ?node ?p ?neighbor } UNION { ?neighbor ?p ?node }`;
    const labels: AsyncIterable<SparqlBinding> =
      await this._queries.executeSparqlBindings(
        this._source.id,
        `SELECT ?id (COUNT(*) AS ?count) WHERE {
${where}
FILTER(isIRI(?neighbor) || isBlank(?neighbor) || isLiteral(?neighbor))
BIND(IF(isIRI(?neighbor), "NamedNode", IF(isBlank(?neighbor), "BlankNode", "Literal")) AS ?id)
} GROUP BY ?id ORDER BY DESC(?count) ?id LIMIT ${graphLimit}`,
      );
    for await (const row of labels) {
      const entry: ExpansionPreviewEntry | null = this._previewEntry(
        row['id']?.value,
        row['count']?.value,
      );
      if (entry !== null) {
        preview.labels.push(entry);
      }
    }
    const relationships: AsyncIterable<SparqlBinding> =
      await this._queries.executeSparqlBindings(
        this._source.id,
        `SELECT ?p (COUNT(*) AS ?count) WHERE { ${where} } GROUP BY ?p ORDER BY DESC(?count) ?p LIMIT ${graphLimit}`,
      );
    for await (const row of relationships) {
      const predicate: Term | undefined = row['p'];
      if (predicate?.termType === 'NamedNode') {
        const entry: ExpansionPreviewEntry | null = this._previewEntry(
          toNT(predicate),
          row['count']?.value,
        );
        if (entry !== null) {
          preview.relationships.push(entry);
        }
      }
    }
    return preview;
  }

  private _previewEntry(
    id: string | undefined,
    value: string | undefined,
  ): ExpansionPreviewEntry | null {
    const count: number = Number(value);
    return id !== undefined && Number.isSafeInteger(count) && count > 0
      ? { id, title: id, count }
      : null;
  }

  private async _graph(query: SparqlQuery): Promise<QueryResult> {
    const quads: AsyncIterable<Quad> = await this._queries.executeSparqlGraph(
      this._source.id,
      query.text,
    );
    const nodes: SMap<string, NodeData> = new SMap<string, NodeData>();
    const edges: SMap<string, EdgeData> = new SMap<string, EdgeData>();
    const limit: number = query.limit ?? graphLimit;
    for await (const quad of quads) {
      const start: string = this._addNode(quad.subject, 'Subject', nodes);
      const end: string = this._addNode(quad.object, 'Object', nodes);
      const predicate: string = toNT(quad.predicate);
      const id: string = JSON.stringify([start, predicate, end]);
      if (!edges.has(id)) {
        edges.set(
          id,
          this._edge(
            id,
            quad.predicate.value,
            start,
            end,
            this._properties(quad.predicate, predicate),
            'Predicate',
          ),
        );
      }
      if (nodes.size + edges.size >= limit) {
        return {
          nodes: nodes.toValueArray(),
          edges: edges.toValueArray(),
          table: [],
          limitReached: true,
        };
      }
    }
    return {
      nodes: nodes.toValueArray(),
      edges: edges.toValueArray(),
      table: [],
      limitReached: false,
    };
  }

  private async _table(query: string): Promise<QueryResult> {
    const bindings: AsyncIterable<SparqlBinding> =
      await this._queries.executeSparqlBindings(this._source.id, query);
    const table: Record<string, PropertyValue>[] = [];
    const columns: SSet<string> = new SSet<string>();
    for await (const binding of bindings) {
      const row: Record<string, PropertyValue> = Object.fromEntries(
        Object.entries(binding).map(
          ([key, term]: [string, Term | undefined]): [
            string,
            PropertyValue,
          ] => {
            columns.add(key);
            return [key, term?.value ?? null];
          },
        ),
      );
      table.push(row);
      if (table.length >= graphLimit) {
        break;
      }
    }
    const complete: Record<string, PropertyValue>[] = table.map(
      (row: Record<string, PropertyValue>): Record<string, PropertyValue> =>
        Object.fromEntries(
          columns
            .toArray()
            .map((key: string): [string, PropertyValue] => [
              key,
              Object.hasOwn(row, key) ? row[key] : null,
            ]),
        ),
    );
    return {
      nodes: [],
      edges: [],
      table: complete,
      limitReached: table.length >= graphLimit,
    };
  }

  private _addNode(
    term: Term,
    name: string,
    nodes: SMap<string, NodeData>,
  ): string {
    const id: string = toNT(term);
    const existing: NodeData | undefined = nodes.get(id);
    if (existing === undefined) {
      nodes.set(
        id,
        this._node(id, [term.termType], this._properties(term, id), name),
      );
    } else if (!existing.namesInQuery.includes(name)) {
      existing.namesInQuery.push(name);
    }
    return id;
  }

  private _properties(
    term: Term,
    reference: string,
  ): Record<string, PropertyValue> {
    const properties: Record<string, PropertyValue> = {
      termType: term.termType,
      value: term.value,
      sparql: reference,
    };
    if (term.termType === 'Literal') {
      properties['language'] = term.language;
      properties['direction'] = term.direction ?? null;
      properties['dataType'] = term.datatype.value;
    }
    return properties;
  }

  private _applyArguments(
    request: Extract<GraphRequest, { type: 'query' }>,
  ): string {
    if (request.query.query === null) {
      throw new InvalidDataError('The query is missing.');
    }
    return request.query.query.replace(
      /\$([\p{L}\p{N}\p{M}_]+)/gu,
      (token: string, key: string): string => {
        if (!Object.hasOwn(request.arguments, key)) {
          return token;
        }
        const value: unknown = request.arguments[key];
        const type: string = request.argumentTypes?.[key] ?? 'string';
        return match(type)
          .returnType<string>()
          .with('urlPathSegment', (): string => {
            if (typeof value !== 'string') {
              throw new InvalidDataError(
                'A URL path segment must be a string.',
              );
            }
            return encodeURIComponent(value);
          })
          .with('sparqlUri', (): string => {
            if (typeof value !== 'string') {
              throw new InvalidDataError('A SPARQL IRI must be a string.');
            }
            const iri: string =
              value.startsWith('<') && value.endsWith('>')
                ? value.slice(1, -1)
                : value;
            return this._iri(iri);
          })
          .otherwise((): string => {
            const serialize: (value: unknown) => string | undefined =
              JSON.stringify;
            const serialized: string | undefined = serialize(value);
            if (serialized === undefined) {
              throw new InvalidDataError(
                'The SPARQL argument has no serialized value.',
              );
            }
            return serialized;
          });
      },
    );
  }

  private _iri(iri: string): string {
    if (
      /[<>]/u.test(iri) ||
      validateIri(iri, IriValidationStrategy.Strict) != null
    ) {
      throw new InvalidDataError(
        'An invalid IRI was supplied to a SPARQL query.',
      );
    }
    return '<' + iri + '>';
  }

  private _term(token: string): string {
    if (token.startsWith('<') && token.endsWith('>')) {
      return this._iri(token.slice(1, -1));
    }
    const literal: RegExpExecArray | null =
      /^"(?:[^"\\\r\n]|\\(?:[tbnrf"'\\]|u[0-9a-f]{4}|U[0-9a-f]{8}))*"(?:@[a-z]+(?:-[a-z\d]+)*(?:--(?:ltr|rtl))?|\^\^<([^<>]*)>)?$/iu.exec(
        token,
      );
    if (literal !== null) {
      const datatype: string | undefined = literal.at(1);
      if (datatype !== undefined) {
        this._iri(datatype);
      }
      return token;
    }
    throw new InvalidDataError(
      'This RDF term cannot be used in a SPARQL VALUES clause.',
    );
  }

  private _values(ids: readonly string[]): string {
    // Blank node labels are scoped to one query result.
    return ids
      .filter((id: string): boolean => !id.startsWith('_:'))
      .map((id: string): string => this._term(id))
      .join(' ');
  }

  private _query(
    request: Exclude<GraphRequest, { type: 'query' }>,
  ): SparqlQuery {
    if (request.type === 'relationships') {
      const patterns: string[] = request.nativeIds.flatMap(
        (id: string): string[] => {
          let terms: unknown;
          try {
            terms = JSON.parse(id);
          } catch {
            throw new InvalidDataError(
              'The SPARQL relationship ID is invalid.',
            );
          }
          if (
            !Array.isArray(terms) ||
            terms.length !== 3 ||
            typeof terms[0] !== 'string' ||
            typeof terms[1] !== 'string' ||
            typeof terms[2] !== 'string'
          ) {
            throw new InvalidDataError(
              'The SPARQL relationship ID is invalid.',
            );
          }
          if (terms[0].startsWith('_:') || terms[2].startsWith('_:')) {
            return [];
          }
          return [
            `(${this._term(terms[0])} ${this._term(terms[1])} ${this._term(terms[2])})`,
          ];
        },
      );
      return {
        text: `CONSTRUCT { ?s ?p ?o } WHERE { VALUES (?s ?p ?o) { ${patterns.join(' ')} } ?s ?p ?o }`,
      };
    }
    const ids: string = this._values(request.nativeIds);
    return match(request)
      .returnType<SparqlQuery>()
      .with({ type: 'node' }, (): SparqlQuery => {
        if (request.nativeIds.length !== 1) {
          throw new InvalidDataError('A single native node ID is required.');
        }
        return {
          text: `CONSTRUCT { ?node ?p ?o . ?s ?p ?node }
WHERE { VALUES ?node { ${ids} } { ?node ?p ?o } UNION { ?s ?p ?node } } LIMIT 1`,
        };
      })
      .with({ type: 'connect' }, (): SparqlQuery => {
        return {
          text: `CONSTRUCT { ?s ?p ?o } WHERE { VALUES ?s { ${ids} } VALUES ?o { ${ids} } ?s ?p ?o }`,
        };
      })
      .with({ type: 'shortestPath' }, (): SparqlQuery => {
        return {
          text: `CONSTRUCT {
  ?source ?p ?target .
  ?source ?p11 ?middle . ?middle ?p21 ?target .
  ?source ?p12 ?middle . ?target ?p22 ?middle .
  ?middle ?p13 ?source . ?middle ?p23 ?target .
} WHERE {
  VALUES ?source { ${ids} } VALUES ?target { ${ids} }
  FILTER(?source != ?target)
  { ?source ?p ?target }
  UNION { ?source ?p11 ?middle . ?middle ?p21 ?target . FILTER(?middle != ?source && ?middle != ?target) }
  UNION { ?source ?p12 ?middle . ?target ?p22 ?middle . FILTER(?middle != ?source && ?middle != ?target) }
  UNION { ?middle ?p13 ?source . ?middle ?p23 ?target . FILTER(?middle != ?source && ?middle != ?target) }
}`,
        };
      })
      .with(
        { type: 'expand' },
        (operation: Extract<GraphRequest, { type: 'expand' }>): SparqlQuery => {
          if (operation.cluster) {
            const neighbors: string = this._values(operation.neighborIds);
            return {
              text: `CONSTRUCT { ?node ?p ?neighbor . ?neighbor ?p ?node }
WHERE { VALUES ?node { ${ids} } VALUES ?neighbor { ${neighbors} }
{ ?node ?p ?neighbor } UNION { ?neighbor ?p ?node } }`,
            };
          }
          const limit: number =
            operation.limit === null ? previewLimit : graphLimit;
          return {
            text: `CONSTRUCT { ?node ?p1 ?o1 . ?o2 ?p2 ?node }
WHERE {
VALUES ?node { ${ids} }
{ ?node ?p1 ?o1 . ${this._expansionFilter(operation.limit, 'p1', 'o1')} }
UNION { ?o2 ?p2 ?node . ${this._expansionFilter(operation.limit, 'p2', 'o2')} }
} LIMIT ${limit}`,
            limit,
          };
        },
      )
      .otherwise((): never => {
        throw new InvalidDataError('Unsupported SPARQL request.');
      });
  }

  private _expansionFilter(
    limit: Extract<GraphRequest, { type: 'expand' }>['limit'],
    predicate: string,
    node: string,
  ): string {
    if (limit === null) {
      return '';
    }
    const predicates: string[] = limit.relationships.map(
      (type: string): string =>
        type.startsWith('<') && type.endsWith('>')
          ? this._iri(type.slice(1, -1))
          : this._iri(type),
    );
    const clauses: string[] = [];
    if (predicates.length > 0) {
      clauses.push(`?${predicate} IN (${predicates.join(', ')})`);
    }
    if (limit.labels.includes('NamedNode')) {
      clauses.push(`isIRI(?${node})`);
    }
    if (limit.labels.includes('BlankNode')) {
      clauses.push(`isBlank(?${node})`);
    }
    if (limit.labels.includes('Literal')) {
      clauses.push(`isLiteral(?${node})`);
    }
    return `FILTER(${clauses.join(' || ') || 'false'})`;
  }
}
