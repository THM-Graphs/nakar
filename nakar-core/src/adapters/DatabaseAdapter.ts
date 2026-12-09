import type { DatabaseSource } from '../data/DatabaseSource';
import type {
  DatabaseSearchCapabilities,
  ExpansionPreview,
} from '../data/DatabaseSearch';
import type { EdgeData } from '../data/EdgeData';
import type { ElementData } from '../data/ElementData';
import type { NodeData } from '../data/NodeData';
import type { PropertyValue } from '../data/PropertyValue';
import type { QueryResult } from '../data/QueryResult';
import type { CanvasRandomDelegate } from '../delegates/CanvasRandomDelegate';
import type { GraphRequest } from '../delegates/GraphRequest';
import type { GraphSourceDelegate } from '../delegates/GraphSourceDelegate';

export const graphLimit: number = 5000;
export const previewLimit: number = 300;

export abstract class DatabaseAdapter {
  public constructor(
    protected readonly _source: DatabaseSource,
    protected readonly _queries: GraphSourceDelegate,
    protected readonly _random: CanvasRandomDelegate,
  ) {}

  protected _node(
    nativeId: string,
    labels: string[],
    properties: Record<string, PropertyValue>,
    name?: string,
  ): NodeData {
    const angle: number = this._random.random() * Math.PI * 2;
    return {
      ...this._element(nativeId, properties, name),
      labels,
      position: { x: 10 * Math.cos(angle), y: 10 * Math.sin(angle) },
      locked: false,
      url: null,
      coverImageUrl: null,
      noteIds: [],
      scenarioGroups: [],
    };
  }

  protected _edge(
    nativeId: string,
    type: string,
    start: string,
    end: string,
    properties: Record<string, PropertyValue>,
    name?: string,
  ): EdgeData {
    return {
      ...this._element(nativeId, properties, name),
      type,
      startNodeId: this._id(start),
      endNodeId: this._id(end),
      startNativeNodeId: start,
      endNativeNodeId: end,
    };
  }

  private _element(
    nativeId: string,
    properties: Record<string, PropertyValue>,
    name?: string,
  ): ElementData {
    return {
      id: this._id(nativeId),
      nativeId,
      sourceId: this._source.id,
      sourceTitle: this._source.title ?? null,
      properties,
      namesInQuery: name === undefined ? [] : [name],
      compressed: [],
      compressedIds: [],
      creationReason: '',
    };
  }

  private _id(nativeId: string): string {
    return JSON.stringify([this._source.id, nativeId]);
  }

  public abstract execute(request: GraphRequest): Promise<QueryResult>;

  public abstract search(term: string): Promise<NodeData[]>;

  public abstract getSearchCapabilities(): Promise<DatabaseSearchCapabilities>;

  public abstract expandNodePreview(
    nativeIds: readonly string[],
  ): Promise<ExpansionPreview>;
}
