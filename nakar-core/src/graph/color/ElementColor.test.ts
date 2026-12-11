import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ElementColor } from '../index';

describe('ElementColor', (): void => {
  describe('schema', (): void => {
    it('accepts both supported color types', (): void => {
      // given
      const custom: unknown = {
        type: 'custom',
        backgroundColor: '#fff',
        textColor: '#000',
      };
      const preset: unknown = { type: 'preset', index: 5 };

      // when
      const actual: boolean[] = [
        ElementColor.schema.safeParse(custom).success,
        ElementColor.schema.safeParse(preset).success,
      ];

      // then
      assert.deepEqual(actual, [true, true]);
    });
    it('rejects a preset outside the allowed indices', (): void => {
      // given
      const invalid: unknown = { type: 'preset', index: 6 };

      // when
      const success: boolean = ElementColor.schema.safeParse(invalid).success;

      // then
      assert.equal(success, false);
    });
  });
});
