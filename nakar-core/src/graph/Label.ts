import type { ElementColor } from './color/ElementColor';
import type { SSet } from 'nakar-core/set';

export class Label {
  public readonly color: ElementColor;
  public readonly count: number;
  public readonly sources: SSet<string>;

  public constructor(data: {
    color: ElementColor;
    count: number;
    sources: SSet<string>;
  }) {
    this.color = data.color;
    this.count = data.count;
    this.sources = data.sources;
  }

  public byIncrementingCount(source: string): Label {
    return new Label({
      color: this.color,
      count: this.count + 1,
      sources: this.sources.byAdding(source),
    });
  }
}
