import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CombinationCache } from './CombinationCache';

describe('CombinationCache', (): void => {
  describe('constructor', (): void => {
    it('creates an empty cache', (): void => {
      // given
      const first: string = 'a';
      const second: string = 'b';

      // when
      const cache: CombinationCache = new CombinationCache();

      // then
      assert.equal(cache.hasCombination(first, second), false);
    });
  });

  describe('addCombination', (): void => {
    it('records a pair of new values in both orders', (): void => {
      // given
      const cache: CombinationCache = new CombinationCache();

      // when
      cache.addCombination('a', 'b');

      // then
      assert.equal(cache.hasCombination('a', 'b'), true);
      assert.equal(cache.hasCombination('b', 'a'), true);
    });

    it('preserves existing pairs when both values are already known', (): void => {
      // given
      const cache: CombinationCache = new CombinationCache();
      cache.addCombination('a', 'b');
      cache.addCombination('c', 'd');

      // when
      cache.addCombination('a', 'c');

      // then
      assert.equal(cache.hasCombination('a', 'c'), true);
      assert.equal(cache.hasCombination('c', 'a'), true);
      assert.equal(cache.hasCombination('a', 'b'), true);
      assert.equal(cache.hasCombination('c', 'd'), true);
    });

    it('records a value paired with itself', (): void => {
      // given
      const cache: CombinationCache = new CombinationCache();

      // when
      cache.addCombination('a', 'a');

      // then
      assert.equal(cache.hasCombination('a', 'a'), true);
    });
  });

  describe('hasCombination', (): void => {
    it('returns false when only the first value is known', (): void => {
      // given
      const cache: CombinationCache = new CombinationCache();
      cache.addCombination('a', 'b');

      // when
      const actual: boolean = cache.hasCombination('a', 'unknown');

      // then
      assert.equal(actual, false);
    });

    it('returns true for a recorded pair', (): void => {
      // given
      const cache: CombinationCache = new CombinationCache();
      cache.addCombination('a', 'b');

      // when
      const actual: boolean = cache.hasCombination('a', 'b');

      // then
      assert.equal(actual, true);
    });

    it('returns false for known values that were never paired', (): void => {
      // given
      const cache: CombinationCache = new CombinationCache();
      cache.addCombination('a', 'b');
      cache.addCombination('c', 'd');

      // when
      const actual: boolean = cache.hasCombination('a', 'c');

      // then
      assert.equal(actual, false);
    });

    it('returns false when only the second value is known', (): void => {
      // given
      const cache: CombinationCache = new CombinationCache();
      cache.addCombination('a', 'b');

      // when
      const actual: boolean = cache.hasCombination('unknown', 'b');

      // then
      assert.equal(actual, false);
    });
  });
});
