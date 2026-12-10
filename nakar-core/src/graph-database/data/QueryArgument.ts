import type { QueryArgumentDataType } from 'nakar-core/graph-database';

export class QueryArgument {
  private readonly _identifier: string;
  private readonly _value: unknown;
  private readonly _dataType: QueryArgumentDataType;

  public constructor(data: {
    identifier: string;
    value: unknown;
    dataType: QueryArgumentDataType;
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

  public get dataType(): QueryArgumentDataType {
    return this._dataType;
  }
}
