import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ElementColorPreset } from '../index';

describe('ElementColorPreset', (): void => {
  describe('create', (): void => {
    it('wraps indices after the last preset', (): void => {
      // given
      const index: number = 7;

      // when
      const color: ElementColorPreset = ElementColorPreset.create({ index });

      // then
      assert.equal(color.index, 1);
    });
  });
  describe('toPlain', (): void => {
    it('serializes a preset using its index', (): void => {
      // given
      const color: ElementColorPreset = new ElementColorPreset({ index: 5 });

      // when
      const plain: ReturnType<ElementColorPreset['toPlain']> = color.toPlain();

      // then
      assert.deepEqual(plain, { type: 'preset', index: 5 });
    });
  });
});
