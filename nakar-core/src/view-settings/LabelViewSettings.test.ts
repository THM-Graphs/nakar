import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LabelViewSettings, ViewSettingsError } from './index';

describe('LabelViewSettings', (): void => {
  describe('constructor', (): void => {
    it('rejects an invalid radius', (): void => {
      // given
      const invalid: number = Number.NaN;

      // when
      const create = (): LabelViewSettings => new LabelViewSettings(invalid);

      // then
      assert.throws(create, ViewSettingsError);
    });
  });

  describe('radius', (): void => {
    it('preserves the previous value when validation fails', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();

      // then
      assert.throws((): void => {
        settings.radius = Number.NaN;
      }, ViewSettingsError);
      assert.equal(settings.radius, 40);
    });

    it('rejects a zero radius', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();

      // then
      assert.throws((): void => {
        settings.radius = 0;
      }, ViewSettingsError);
      assert.equal(settings.radius, 40);
    });
  });

  describe('customRadius', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();

      // when
      settings.customRadius = true;

      // then
      assert.equal(settings.customRadius, true);
    });
  });

  describe('titleProperty', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();

      // when
      settings.titleProperty = 'name';

      // then
      assert.equal(settings.titleProperty, 'name');
    });
  });

  describe('customTitleProperty', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();

      // when
      settings.customTitleProperty = true;

      // then
      assert.equal(settings.customTitleProperty, true);
    });
  });

  describe('colorIndex', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();

      // when
      settings.colorIndex = 5;

      // then
      assert.equal(settings.colorIndex, 5);
    });

    it('rejects fractional colors and preserves the previous color', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();
      settings.colorIndex = 3;

      // then
      assert.throws((): void => {
        settings.colorIndex = 1.5;
      }, ViewSettingsError);
      assert.equal(settings.colorIndex, 3);
    });

    it('rejects a negative color index', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();

      // then
      assert.throws((): void => {
        settings.colorIndex = -1;
      }, ViewSettingsError);
      assert.equal(settings.colorIndex, 0);
    });

    it('rejects a color index above five', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings();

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
      const settings: LabelViewSettings = new LabelViewSettings(0.5);

      // then
      assert.doesNotThrow((): void => {
        settings.validate();
      });
    });
  });

  describe('copy', (): void => {
    it('returns an independent copy of the configured values', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings(
        24,
        true,
        4,
        'name',
        true,
      );

      // when
      const copy: LabelViewSettings = settings.copy();
      copy.radius = 12;

      // then
      assert.notEqual(copy, settings);
      assert.equal(settings.radius, 24);
      assert.equal(copy.radius, 12);
      assert.equal(copy.colorIndex, 4);
      assert.equal(copy.customRadius, true);
      assert.equal(copy.titleProperty, 'name');
      assert.equal(copy.customTitleProperty, true);
    });
  });
});
