import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CircleLayoutEngine } from './CircleLayoutEngine';

describe('CircleLayoutEngine', (): void => {
  describe('layout', (): void => {
    it('returns an empty ordering for empty input', (): void => {
      // given
      const engine: CircleLayoutEngine = new CircleLayoutEngine();
      const input: number[] = [];

      // when
      const actual: number[] = engine.layout(input, (item: number): number => {
        return item;
      });

      // then
      assert.deepEqual(actual, []);
    });

    it('spaces the highest-valued third evenly without modifying the input', (): void => {
      // given
      const engine: CircleLayoutEngine = new CircleLayoutEngine();
      const input: number[] = [1, 6, 2, 4, 5, 3];

      // when
      const actual: number[] = engine.layout(input, (item: number): number => {
        return item;
      });

      // then
      assert.equal(actual[0], 6);
      assert.equal(actual[3], 5);
      assert.deepEqual(
        [...actual].sort((a: number, b: number): number => a - b),
        [1, 2, 3, 4, 5, 6],
      );
      assert.deepEqual(input, [1, 6, 2, 4, 5, 3]);
    });
  });
});
