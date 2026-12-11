import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PropertyCollection } from './index';

describe('PropertyCollection', (): void => {
  describe('getStringValueOfProperty', (): void => {
    it('returns the original nonblank string', (): void => {
      // given
      const properties: PropertyCollection = PropertyCollection.fromRecord({
        title: ' Ada ',
      });

      // when
      const actual: string | null =
        properties.getStringValueOfProperty('title');

      // then
      assert.equal(actual, ' Ada ');
    });
    it('returns null for a missing key', (): void => {
      // given
      const properties: PropertyCollection = PropertyCollection.fromRecord({});

      // when
      const actual: string | null =
        properties.getStringValueOfProperty('title');

      // then
      assert.equal(actual, null);
    });
    it('returns null for a numeric value', (): void => {
      // given
      const properties: PropertyCollection = PropertyCollection.fromRecord({
        title: 42,
      });

      // when
      const actual: string | null =
        properties.getStringValueOfProperty('title');

      // then
      assert.equal(actual, null);
    });
    it('returns null for a blank value', (): void => {
      // given
      const properties: PropertyCollection = PropertyCollection.fromRecord({
        title: ' ',
      });

      // when
      const actual: string | null =
        properties.getStringValueOfProperty('title');

      // then
      assert.equal(actual, null);
    });
  });
  describe('firstStringValue', (): void => {
    it('skips nonstrings and blank strings in insertion order', (): void => {
      // given
      const properties: PropertyCollection = PropertyCollection.fromRecord({
        count: 2,
        empty: ' ',
        name: 'Ada',
        alias: 'A',
      });

      // when
      const actual: string | null = properties.firstStringValue();

      // then
      assert.equal(actual, 'Ada');
    });
    it('returns null when no string qualifies', (): void => {
      // given
      const properties: PropertyCollection = PropertyCollection.fromRecord({
        count: 2,
        empty: ' ',
      });

      // when
      const actual: string | null = properties.firstStringValue();

      // then
      assert.equal(actual, null);
    });
  });
  describe('copy', (): void => {
    it('isolates updates to the property map', (): void => {
      // given
      const properties: PropertyCollection = PropertyCollection.fromPlain({
        properties: { title: 'Ada' },
      });

      // when
      const copied: PropertyCollection = properties.copy();
      copied.properties.set('title', 'Grace');

      // then
      assert.deepEqual(properties.toPlain(), { properties: { title: 'Ada' } });
      assert.deepEqual(copied.toPlain(), { properties: { title: 'Grace' } });
    });
  });
});
