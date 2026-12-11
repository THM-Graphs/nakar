import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ElementColorCustom } from '../index';

describe('ElementColorCustom', (): void => {
  describe('toPlain', (): void => {
    it('serializes the foreground and background colors', (): void => {
      // given
      const color: ElementColorCustom = new ElementColorCustom({
        backgroundColor: '#fff',
        textColor: '#000',
      });

      // when
      const plain: ReturnType<ElementColorCustom['toPlain']> = color.toPlain();

      // then
      assert.deepEqual(plain, {
        type: 'custom',
        backgroundColor: '#fff',
        textColor: '#000',
      });
    });
  });
});
