import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EdgeViewSettings, ViewSettingsError } from './index';

describe('EdgeViewSettings', (): void => {
  describe('constructor', (): void => {
    it('rejects an invalid width', (): void => {
      // given
      const invalid: number = 0;

      // when
      const create = (): EdgeViewSettings => new EdgeViewSettings(invalid);

      // then
      assert.throws(create, ViewSettingsError);
    });
  });

  describe('width', (): void => {
    it('preserves the previous value when validation fails', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings();

      // then
      assert.throws((): void => {
        settings.width = 0;
      }, ViewSettingsError);
      assert.equal(settings.width, 2);
    });

    it('rejects a nonfinite width', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings();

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
      const settings: EdgeViewSettings = new EdgeViewSettings();

      // when
      settings.customWidth = true;

      // then
      assert.equal(settings.customWidth, true);
    });
  });

  describe('customColor', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings();

      // when
      settings.customColor = true;

      // then
      assert.equal(settings.customColor, true);
    });
  });

  describe('colorIndex', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings();

      // when
      settings.colorIndex = 5;

      // then
      assert.equal(settings.colorIndex, 5);
    });

    it('rejects fractional colors and preserves the previous color', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings();
      settings.colorIndex = 3;

      // then
      assert.throws((): void => {
        settings.colorIndex = 1.5;
      }, ViewSettingsError);
      assert.equal(settings.colorIndex, 3);
    });

    it('rejects a negative color index', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings();

      // then
      assert.throws((): void => {
        settings.colorIndex = -1;
      }, ViewSettingsError);
      assert.equal(settings.colorIndex, 0);
    });

    it('rejects a color index above five', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings();

      // then
      assert.throws((): void => {
        settings.colorIndex = 6;
      }, ViewSettingsError);
      assert.equal(settings.colorIndex, 0);
    });
  });

  describe('validate', (): void => {
    it('accepts positive dimensions and the lowest color index', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings(0.5);

      // then
      assert.doesNotThrow((): void => {
        settings.validate();
      });
    });
  });

  describe('copy', (): void => {
    it('returns an independent copy of the configured values', (): void => {
      // given
      const settings: EdgeViewSettings = new EdgeViewSettings(3, true, 4, true);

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
