import z from 'zod';
import { ParameterDataType } from './ParameterDataType';

export class Parameter {
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    id: z.string(),
    identifier: z.string(),
    title: z.string(),
    defaultValue: z.string().nullable(),
    dataType: z.enum(ParameterDataType),
    allowedLabels: z.array(z.string()),
  });

  private readonly _id: string;
  private readonly _identifier: string;
  private readonly _title: string;
  private readonly _defaultValue: string | null;
  private readonly _dataType: ParameterDataType;
  private readonly _allowedLabels: string[];

  public constructor(data: {
    id: string;
    identifier: string;
    title: string;
    defaultValue: string | null;
    dataType: ParameterDataType;
    allowedLabels: string[];
  }) {
    this._id = data.id;
    this._identifier = data.identifier;
    this._title = data.title;
    this._defaultValue = data.defaultValue;
    this._dataType = data.dataType;
    this._allowedLabels = data.allowedLabels;
  }

  public get id(): string {
    return this._id;
  }

  public get identifier(): string {
    return this._identifier;
  }

  public get title(): string {
    return this._title;
  }

  public get defaultValue(): string | null {
    return this._defaultValue;
  }

  public get dataType(): ParameterDataType {
    return this._dataType;
  }

  public get allowedLabels(): string[] {
    return this._allowedLabels;
  }

  public static fromPlain(data: z.infer<typeof this.schema>): Parameter {
    return new Parameter({
      id: data.id,
      identifier: data.identifier,
      title: data.title,
      defaultValue: data.defaultValue,
      dataType: data.dataType,
      allowedLabels: data.allowedLabels,
    });
  }

  public toPlain(): z.infer<typeof Parameter.schema> {
    return {
      id: this._id,
      identifier: this._identifier,
      title: this._title,
      defaultValue: this._defaultValue,
      dataType: this._dataType,
      allowedLabels: this._allowedLabels,
    };
  }

  public copy(): Parameter {
    return new Parameter({
      id: this._id,
      identifier: this._identifier,
      title: this._title,
      defaultValue: this._defaultValue,
      dataType: this._dataType,
      allowedLabels: [...this._allowedLabels],
    });
  }
}
