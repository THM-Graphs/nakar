import type { ExpandNodePreviewResultEntry } from 'nakar-core/graph-database';

export class ExpandNodePreviewResult {
  public constructor(
    public readonly labels: ExpandNodePreviewResultEntry[],
    public readonly relationships: ExpandNodePreviewResultEntry[],
  ) {}

  public static empty(): ExpandNodePreviewResult {
    return new ExpandNodePreviewResult([], []);
  }
}
