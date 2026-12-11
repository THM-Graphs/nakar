import { z } from 'zod';
import { SMap } from 'nakar-core/map';
import { Parameter } from 'nakar-core/scenario';

export class GraphMetaData {
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    scenarioId: z.string().nullable(),
    arguments: z.record(z.string(), z.string()),
    parameters: z.array(Parameter.schema),
  });

  private _scenarioId: string | null;
  private _arguments: SMap<string, string>;
  private _parameters: Parameter[];

  public constructor(data: {
    scenarioId: string | null;
    arguments: SMap<string, string>;
    parameters: Parameter[];
  }) {
    this._scenarioId = data.scenarioId;
    this._arguments = data.arguments;
    this._parameters = data.parameters;
  }

  public get scenarioId(): string | null {
    return this._scenarioId;
  }

  public get arguments(): SMap<string, string> {
    return this._arguments;
  }

  public get parameters(): Parameter[] {
    return this._parameters;
  }

  public static empty(): GraphMetaData {
    return new GraphMetaData({
      scenarioId: null,
      arguments: new SMap(),
      parameters: [],
    });
  }

  public static fromPlain(data: z.infer<typeof this.schema>): GraphMetaData {
    return new GraphMetaData({
      scenarioId: data.scenarioId,
      arguments: SMap.fromRecord(data.arguments),
      parameters: data.parameters.map(
        (p: z.infer<typeof Parameter.schema>): Parameter =>
          Parameter.fromPlain(p),
      ),
    });
  }

  public toPlain(): z.infer<typeof GraphMetaData.schema> {
    return {
      scenarioId: this._scenarioId,
      arguments: this._arguments.toRecord(),
      parameters: this._parameters.map(
        (p: Parameter): z.infer<typeof Parameter.schema> => p.toPlain(),
      ),
    };
  }

  public copy(): GraphMetaData {
    return new GraphMetaData({
      scenarioId: this._scenarioId,
      arguments: this._arguments.copy(),
      parameters: this._parameters.map((p: Parameter): Parameter => p.copy()),
    });
  }

  public reset(
    scenarioId: string,
    scenarioArguments: SMap<string, string>,
    parameters: Parameter[],
  ): void {
    this._scenarioId = scenarioId;
    this._arguments = scenarioArguments;
    this._parameters = parameters;
  }

  public clearCurrentScenario(): void {
    this._scenarioId = null;
    this._arguments = new SMap();
    this._parameters = [];
  }
}
