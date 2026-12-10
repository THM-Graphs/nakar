import { match } from 'ts-pattern';
import { LimitConfigType } from './LimitConfigType';
import { LimitConfigCollectionType } from './LimitConfigCollectionType';

export class LimitConfig {
  public static readonly maximalElements: number = 5000;
  public static readonly maximalPreviewElements: number = 300;

  public constructor(
    private readonly _type: LimitConfigType,
    private readonly _collectionType: LimitConfigCollectionType,
  ) {}

  public get collectionType(): LimitConfigCollectionType {
    return this._collectionType;
  }

  public getLimit(): number {
    return match(this._type)
      .with(
        LimitConfigType.preview,
        (): number => LimitConfig.maximalPreviewElements,
      )
      .with(LimitConfigType.default, (): number => LimitConfig.maximalElements)
      .exhaustive();
  }

  public shouldCollectGraphElements(): boolean {
    return this._collectionType === LimitConfigCollectionType.graphElements;
  }

  public shouldCollectTableData(): boolean {
    return this._collectionType === LimitConfigCollectionType.tableData;
  }
}
