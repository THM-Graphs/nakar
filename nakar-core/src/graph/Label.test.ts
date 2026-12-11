import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SSet } from 'nakar-core/set';
import { ElementColorPreset, Label } from './index';

describe('Label', (): void => {
  describe('byIncrementingCount', (): void => {
    it('counts an additional occurrence from an existing source', (): void => {
      // given
      const label: Label = new Label({
        color: new ElementColorPreset({ index: 0 }),
        count: 1,
        sources: new SSet(['db']),
      });

      // when
      const updated: Label = label.byIncrementingCount('db');

      // then
      assert.equal(updated.count, 2);
      assert.deepEqual(updated.sources.toArray(), ['db']);
    });
    it('tracks new sources independently', (): void => {
      // given
      const label: Label = new Label({
        color: new ElementColorPreset({ index: 0 }),
        count: 1,
        sources: new SSet(['a']),
      });

      // when
      const updated: Label = label.byIncrementingCount('b');

      // then
      assert.deepEqual(updated.sources.toArray(), ['a', 'b']);
      assert.deepEqual(label.sources.toArray(), ['a']);
    });
  });
});
