import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ElementPosition } from './index';

describe('ElementPosition', (): void => {
  describe('average', (): void => {
    it('returns the origin with no positions', (): void => {
      // given
      const positions: ElementPosition[] = [];

      // when
      const actual: ElementPosition = ElementPosition.average(positions);

      // then
      assert.deepEqual(actual.toPlain(), { x: 0, y: 0 });
    });
    it('averages both axes', (): void => {
      // given
      const positions: ElementPosition[] = [
        new ElementPosition({ x: 3, y: -3 }),
        new ElementPosition({ x: 9, y: 5 }),
      ];

      // when
      const actual: ElementPosition = ElementPosition.average(positions);

      // then
      assert.deepEqual(actual.toPlain(), { x: 6, y: 1 });
    });
  });
  describe('copy', (): void => {
    it('copies coordinates independently', (): void => {
      // given
      const position: ElementPosition = ElementPosition.fromPlain({
        x: 3,
        y: 7,
      });

      // when
      const copied: ElementPosition = position.copy();
      copied.x = 9;

      // then
      assert.deepEqual(position.toPlain(), { x: 3, y: 7 });
      assert.deepEqual(copied.toPlain(), { x: 9, y: 7 });
    });
  });
});
