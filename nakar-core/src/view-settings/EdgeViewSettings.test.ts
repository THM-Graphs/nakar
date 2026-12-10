import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EdgeViewSettings,
  type EdgeViewSettingsPlain,
  ViewSettingsError,
} from './index';

describe('EdgeViewSettings', (): void => {
  describe('fromPlain', (): void => {
    it('fills missing values with defaults', (): void => {
      // given
      const plain: EdgeViewSettingsPlain = {};

      // when
      const actual: EdgeViewSettings = EdgeViewSettings.fromPlain(plain);

      // then
      assert.deepEqual(actual.toPlain(), EdgeViewSettings.default().toPlain());
    });

    it('restores persisted values including the numeric color index', (): void => {
      // given
      const plain: EdgeViewSettingsPlain = {
        width: 7,
        customWidth: true,
        colorIndex: 4,
        customColor: true,
      };

      // when
      const actual: EdgeViewSettings = EdgeViewSettings.fromPlain(plain);

      // then
      assert.equal(actual.width, 7);
      assert.equal(actual.colorIndex, 4);
      assert.equal(actual.customWidth, true);
      assert.equal(actual.customColor, true);
    });
  });

  describe('toPlain', (): void => {
    it('serializes every value including the numeric color index', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings({
        width: 7,
        customWidth: true,
        colorIndex: 4,
        customColor: true,
      });

      // when
      const actual: EdgeViewSettingsPlain = settings.toPlain();

      // then
      assert.deepEqual(actual, {
        width: 7,
        customWidth: true,
        colorIndex: 4,
        customColor: true,
      });
    });
  });

  describe('default', (): void => {
    it('creates settings with the default values', (): void => {
      // given
      const previous: EdgeViewSettings = EdgeViewSettings.default();

      // when
      const actual: EdgeViewSettings = EdgeViewSettings.default();

      // then
      assert.notEqual(actual, previous);
      assert.equal(actual.width, 2);
      assert.equal(actual.customWidth, false);
      assert.equal(actual.colorIndex, 0);
      assert.equal(actual.customColor, false);
    });
  });

  describe('constructor', (): void => {
    it('rejects an invalid width', (): void => {
      // given
      const invalid: number = 0;

      // when
      const create = (): EdgeViewSettings =>
        new EdgeViewSettings({
          width: invalid,
          customWidth: false,
          colorIndex: 0,
          customColor: false,
        });

      // then
      assert.throws(create, ViewSettingsError);
    });
  });

  describe('width', (): void => {
    it('preserves the previous value when validation fails', (): void => {
      // given
      const settings: EdgeViewSettings = EdgeViewSettings.default();

      // then
      assert.throws((): void => {
        settings.width = 0;
      }, ViewSettingsError);
      assert.equal(settings.width, 2);
    });

    it('rejects a nonfinite width', (): void => {
      // given
      const settings: EdgeViewSettings = EdgeViewSettings.default();

      // then
      assert.throws((): void => {
        settings.width = Number.POSITIVE_INFINITY;
      }, ViewSettingsError);
      assert.equal(settings.width, 2);
    });
  });

  describe('customWidth', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: EdgeViewSettings = EdgeViewSettings.default();

      // when
      settings.customWidth = true;

      // then
      assert.equal(settings.customWidth, true);
    });
  });

  describe('customColor', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: EdgeViewSettings = EdgeViewSettings.default();

      // when
      settings.customColor = true;

      // then
      assert.equal(settings.customColor, true);
    });
  });

  describe('colorIndex', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: EdgeViewSettings = EdgeViewSettings.default();

      // when
      settings.colorIndex = 5;

      // then
      assert.equal(settings.colorIndex, 5);
    });
  });

  describe('validate', (): void => {
    it('accepts positive dimensions and the lowest color index', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings({
        width: 0.5,
        customWidth: false,
        colorIndex: 0,
        customColor: false,
      });

      // then
      assert.doesNotThrow((): void => {
        settings.validate();
      });
    });
  });

  describe('copy', (): void => {
    it('returns an independent copy of the configured values', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings({
        width: 3,
        customWidth: true,
        colorIndex: 4,
        customColor: true,
      });

      // when
      const copy: EdgeViewSettings = settings.copy();
      copy.width = 12;

      // then
      assert.notEqual(copy, settings);
      assert.equal(settings.width, 3);
      assert.equal(copy.width, 12);
      assert.equal(copy.colorIndex, 4);
      assert.equal(copy.customWidth, true);
      assert.equal(copy.customColor, true);
    });
  });
});
