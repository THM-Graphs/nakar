import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Range } from './Range';

describe('Range', (): void => {
  describe('constructor', (): void => {
    it('throws for floor greater than ceiling', (): void => {
      // when
      let error: unknown;
      try {
        new Range({ floor: 2, ceiling: 1 });
      } catch (caught: unknown) {
        error = caught;
      }

      // then
      assert.ok(error instanceof Error);
      assert.match(
        error.message,
        /Cannot create Range with floor 2 and ceiling 1\./,
      );
    });

    it('sets floor and ceiling values', (): void => {
      // when
      const range: Range = new Range({ floor: 1, ceiling: 4 });

      // then
      assert.equal(range.floor, 1);
      assert.equal(range.ceiling, 4);
    });
  });

  describe('delta', (): void => {
    it('returns difference between ceiling and floor', (): void => {
      // given
      const range: Range = new Range({ floor: 1, ceiling: 4 });

      // when
      const actual: number = range.delta;

      // then
      assert.equal(actual, 3);
    });
  });

  describe('clamp', (): void => {
    describe('static', (): void => {
      it('returns minimum for values below range', (): void => {
        // when
        const actual: number = Range.clamp(5, 10, 20);

        // then
        assert.equal(actual, 10);
      });

      it('returns maximum for values above range', (): void => {
        // when
        const actual: number = Range.clamp(25, 10, 20);

        // then
        assert.equal(actual, 20);
      });

      it('returns value for values inside range', (): void => {
        // when
        const actual: number = Range.clamp(15, 10, 20);

        // then
        assert.equal(actual, 15);
      });
    });

    describe('instance', (): void => {
      it('uses range bounds for lower overflow', (): void => {
        // given
        const range: Range = new Range({ floor: 10, ceiling: 20 });

        // when
        const actual: number = range.clamp(9);

        // then
        assert.equal(actual, 10);
      });

      it('uses range bounds for upper overflow', (): void => {
        // given
        const range: Range = new Range({ floor: 10, ceiling: 20 });

        // when
        const actual: number = range.clamp(21);

        // then
        assert.equal(actual, 20);
      });

      it('returns value inside bounds unchanged', (): void => {
        // given
        const range: Range = new Range({ floor: 10, ceiling: 20 });

        // when
        const actual: number = range.clamp(12);

        // then
        assert.equal(actual, 12);
      });
    });
  });

  describe('one', (): void => {
    it('creates a single-point range at one', (): void => {
      // when
      const one: Range = Range.one();

      // then
      assert.equal(one.floor, 1);
      assert.equal(one.ceiling, 1);
    });
  });

  describe('isScalable', (): void => {
    it('returns true for positive bounds', (): void => {
      // given
      const source: Range = new Range({ floor: 1, ceiling: 2 });

      // then
      assert.equal(source.isScalable(), true);
    });

    it('returns true when both bounds are zero', (): void => {
      // given
      const source: Range = new Range({ floor: 0, ceiling: 0 });

      // then
      assert.equal(source.isScalable(), true);
    });

    it('returns false when only the floor is negative', (): void => {
      // given
      const source: Range = new Range({ floor: -1, ceiling: 1 });

      // then
      assert.equal(source.isScalable(), false);
    });

    it('returns false when both bounds are negative', (): void => {
      // given
      const source: Range = new Range({ floor: -2, ceiling: -1 });

      // then
      assert.equal(source.isScalable(), false);
    });
  });

  describe('scaleValueLinear', (): void => {
    it('throws when the source floor is negative', (): void => {
      // given
      const source: Range = new Range({ floor: -1, ceiling: 1 });

      // then
      assert.throws(
        (): number => source.scaleValueLinear(Range.one(), 0),
        /Cannot scale a Range with negative bounds\./,
      );
    });

    it('maps value proportionally for non-zero delta', (): void => {
      // given
      const from: Range = new Range({ floor: 0, ceiling: 10 });
      const to: Range = new Range({ floor: 0, ceiling: 100 });

      // when
      const actual: number = from.scaleValueLinear(to, 2);

      // then
      assert.equal(actual, 20);
    });

    it('returns target floor when source delta is zero', (): void => {
      // given
      const source: Range = new Range({ floor: 5, ceiling: 5 });
      const to: Range = new Range({ floor: 0, ceiling: 100 });

      // when
      const actual: number = source.scaleValueLinear(to, 99);

      // then
      assert.equal(actual, 0);
    });
  });

  describe('positionOfValueInPercent', (): void => {
    it('returns relative position', (): void => {
      // given
      const from: Range = new Range({ floor: 0, ceiling: 10 });

      // when
      const actual: number = from.positionOfValueInPercent(2.5);

      // then
      assert.equal(actual, 0.25);
    });
  });

  describe('scaled', (): void => {
    it('throws before applying the scaler when both bounds are negative', (): void => {
      // given
      const source: Range = new Range({ floor: -2, ceiling: -1 });
      const scaler = (): number => {
        return assert.fail(
          'The scaler must not be called for negative bounds.',
        );
      };

      // then
      assert.throws(
        (): Range => source.scaled(scaler),
        /Cannot scale a Range with negative bounds\./,
      );
    });

    it('transforms floor using scaler', (): void => {
      // given
      const source: Range = new Range({ floor: 2, ceiling: 4 });

      // when
      const scaled: Range = source.scaled((value: number): number => {
        return value * 3;
      });

      // then
      assert.equal(scaled.floor, 6);
    });

    it('transforms ceiling using scaler', (): void => {
      // given
      const source: Range = new Range({ floor: 2, ceiling: 4 });

      // when
      const scaled: Range = source.scaled((value: number): number => {
        return value * 3;
      });

      // then
      assert.equal(scaled.ceiling, 12);
    });

    it('keeps derived delta consistent after scaling', (): void => {
      // given
      const source: Range = new Range({ floor: 2, ceiling: 4 });

      // when
      const scaled: Range = source.scaled((value: number): number => {
        return value * 3;
      });

      // then
      assert.equal(scaled.delta, 6);
    });

    it('creates a new range instance', (): void => {
      // given
      const source: Range = new Range({ floor: 2, ceiling: 4 });

      // when
      const scaled: Range = source.scaled((value: number): number => {
        return value;
      });

      // then
      assert.notEqual(scaled, source);
    });
  });

  describe('scaleValue', (): void => {
    it('throws when the source floor is negative', (): void => {
      // given
      const source: Range = new Range({ floor: -1, ceiling: 10 });

      // then
      assert.throws(
        (): number => source.scaleValue(Range.one(), 1, 'log10'),
        /Cannot scale a Range with negative bounds\./,
      );
    });

    it('supports positive bounds below one on a logarithmic scale', (): void => {
      // given
      const source: Range = new Range({ floor: 0.25, ceiling: 1 });
      const target: Range = new Range({ floor: 0, ceiling: 10 });

      // then
      assert.equal(source.scaleValue(target, 0.5, 'log2'), 5);
    });

    it('supports linear mode', (): void => {
      // given
      const from: Range = new Range({ floor: 0, ceiling: 10 });
      const to: Range = new Range({ floor: 0, ceiling: 100 });

      // when
      const actual: number = from.scaleValue(to, 2, 'linear');

      // then
      assert.equal(actual, 20);
    });

    it('supports log10 mode', (): void => {
      // given
      const from: Range = new Range({ floor: 1, ceiling: 100 });
      const to: Range = new Range({ floor: 0, ceiling: 1 });

      // when
      const actual: number = from.scaleValue(to, 10, 'log10');

      // then
      assert.equal(actual, 0.5);
    });

    it('supports log2 mode', (): void => {
      // given
      const from: Range = new Range({ floor: 1, ceiling: 8 });
      const to: Range = new Range({ floor: 0, ceiling: 1 });

      // when
      const actual: number = from.scaleValue(to, 2, 'log2');

      // then
      assert.equal(actual, 1 / 3);
    });

    it('supports natural logarithm mode', (): void => {
      // given
      const from: Range = new Range({ floor: 1, ceiling: Math.E ** 2 });
      const to: Range = new Range({ floor: 0, ceiling: 1 });

      // when
      const actual: number = from.scaleValue(to, Math.E, 'logn');

      // then
      assert.equal(actual, 0.5);
    });

    it('handles zero without applying logarithm', (): void => {
      // given
      const from: Range = new Range({ floor: 0, ceiling: 100 });
      const to: Range = new Range({ floor: 0, ceiling: 1 });

      // when
      const actual: number = from.scaleValue(to, 0, 'log10');

      // then
      assert.equal(actual, 0);
    });
  });
});
