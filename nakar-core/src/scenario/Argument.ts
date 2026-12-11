import type { ParameterDataType } from './ParameterDataType';

export class Argument {
  private readonly _identifier: string;
  private readonly _value: unknown;
  private readonly _dataType: ParameterDataType;

  public constructor(data: {
    identifier: string;
    value: unknown;
    dataType: ParameterDataType;
  }) {
    this._identifier = data.identifier;
    this._value = data.value;
    this._dataType = data.dataType;
  }

  public get identifier(): string {
    return this._identifier;
  }

  public get value(): unknown {
    return this._value;
  }

  public get dataType(): ParameterDataType {
    return this._dataType;
  }
}
