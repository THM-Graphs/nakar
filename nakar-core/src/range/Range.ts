import type { ScaleType } from './ScaleType';
import { match } from 'ts-pattern';

/** A numeric interval with inclusive bounds. */
export class Range {
  /** Lower bound of the interval. */
  public readonly floor: number;

  /** Upper bound of the interval. */
  public readonly ceiling: number;

  /** Creates an interval and throws if the lower bound exceeds the upper bound. */
  public constructor(data: { floor: number; ceiling: number }) {
    if (data.floor > data.ceiling) {
      throw new Error(
        `Cannot create Range with floor ${data.floor.toString()} and ceiling ${data.ceiling.toString()}.`,
      );
    }

    this.floor = data.floor;
    this.ceiling = data.ceiling;
  }

  /** Difference between the upper and lower bounds. */
  public get delta(): number {
    return this.ceiling - this.floor;
  }

  /** Restricts a value to the supplied bounds. */
  public static clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  /** Returns the interval whose bounds are both `1`. */
  public static one(): Range {
    return new Range({ floor: 1, ceiling: 1 });
  }

  /** Restricts a value to this interval. */
  public clamp(value: number): number {
    return Range.clamp(value, this.floor, this.ceiling);
  }

  /**
   * Transforms the value and source bounds using the chosen scale, then maps the
   * result to the target interval.
   *
   * @throws If either bound of the source interval is negative.
   */
  public scaleValue(to: Range, value: number, scaleType: ScaleType): number {
    const scaler = (i: number): number => {
      if (i === 0) {
        return 0;
      }
      return match(scaleType)
        .with('linear', (): number => i)
        .with('logn', (): number => Math.log(i))
        .with('log2', (): number => Math.log2(i))
        .with('log10', (): number => Math.log10(i))
        .exhaustive();
    };

    return this.scaled(scaler)._scaleValueLinear(to, scaler(value));
  }

  /**
   * Linearly maps a value to the target interval. A zero-width source maps to
   * the target's lower bound.
   *
   * @throws If either bound of the source interval is negative.
   */
  public scaleValueLinear(to: Range, value: number): number {
    this._assertScalable();
    return this._scaleValueLinear(to, value);
  }

  /**
   * Returns the relative position as a fraction, with `0` and `1` at the bounds
   * of a nonzero-width interval.
   */
  public positionOfValueInPercent(value: number): number {
    return (value - this.floor) / this.delta;
  }

  /**
   * Applies the supplied function to both bounds and constructs a new interval.
   *
   * @throws If either bound of this interval is negative.
   */
  public scaled(scaler: (i: number) => number): Range {
    this._assertScalable();
    return new Range({
      floor: scaler(this.floor),
      ceiling: scaler(this.ceiling),
    });
  }

  /**
   * Checks whether this interval satisfies the bound requirement for scaling.
   *
   * @returns False if either bound is negative, otherwise true.
   */
  public isScalable(): boolean {
    return !(this.floor < 0 || this.ceiling < 0);
  }

  private _assertScalable(): void {
    if (!this.isScalable()) {
      throw new Error('Cannot scale a Range with negative bounds.');
    }
  }

  private _scaleValueLinear(to: Range, value: number): number {
    if (this.delta === 0) {
      return to.floor;
    }
    return to.floor + to.delta * this.positionOfValueInPercent(value);
  }
}
