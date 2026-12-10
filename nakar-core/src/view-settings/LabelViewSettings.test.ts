import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  LabelViewSettings,
  type LabelViewSettingsPlain,
  ViewSettingsError,
} from './index';

describe('LabelViewSettings', (): void => {
  describe('fromPlain', (): void => {
    it('fills missing values with defaults', (): void => {
      // given
      const plain: LabelViewSettingsPlain = {};

      // when
      const actual: LabelViewSettings = LabelViewSettings.fromPlain(plain);

      // then
      assert.deepEqual(actual.toPlain(), LabelViewSettings.default().toPlain());
    });

    it('restores persisted values including the numeric color index', (): void => {
      // given
      const plain: LabelViewSettingsPlain = {
        radius: 25,
        customRadius: true,
        colorIndex: 5,
        titleProperty: 'name',
        customTitleProperty: true,
      };

      // when
      const actual: LabelViewSettings = LabelViewSettings.fromPlain(plain);

      // then
      assert.equal(actual.radius, 25);
      assert.equal(actual.colorIndex, 5);
      assert.equal(actual.customRadius, true);
      assert.equal(actual.titleProperty, 'name');
      assert.equal(actual.customTitleProperty, true);
    });
  });

  describe('toPlain', (): void => {
    it('serializes every value including the numeric color index', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings({
        radius: 25,
        customRadius: true,
        colorIndex: 5,
        titleProperty: 'name',
        customTitleProperty: true,
      });

      // when
      const actual: LabelViewSettingsPlain = settings.toPlain();

      // then
      assert.deepEqual(actual, {
        radius: 25,
        customRadius: true,
        colorIndex: 5,
        titleProperty: 'name',
        customTitleProperty: true,
      });
    });
  });

  describe('default', (): void => {
    it('creates settings with the default values', (): void => {
      // given
      const previous: LabelViewSettings = LabelViewSettings.default();

      // when
      const actual: LabelViewSettings = LabelViewSettings.default();

      // then
      assert.notEqual(actual, previous);
      assert.equal(actual.radius, 40);
      assert.equal(actual.customRadius, false);
      assert.equal(actual.colorIndex, 0);
      assert.equal(actual.titleProperty, '');
      assert.equal(actual.customTitleProperty, false);
    });
  });

  describe('constructor', (): void => {
    it('rejects an invalid radius', (): void => {
      // given
      const invalid: number = Number.NaN;

      // when
      const create = (): LabelViewSettings =>
        new LabelViewSettings({
          radius: invalid,
          customRadius: false,
          colorIndex: 0,
          titleProperty: '',
          customTitleProperty: false,
        });

      // then
      assert.throws(create, ViewSettingsError);
    });
  });

  describe('radius', (): void => {
    it('preserves the previous value when validation fails', (): void => {
      // given
      const settings: LabelViewSettings = LabelViewSettings.default();

      // then
      assert.throws((): void => {
        settings.radius = Number.NaN;
      }, ViewSettingsError);
      assert.equal(settings.radius, 40);
    });

    it('rejects a zero radius', (): void => {
      // given
      const settings: LabelViewSettings = LabelViewSettings.default();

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
      const settings: LabelViewSettings = LabelViewSettings.default();

      // when
      settings.customRadius = true;

      // then
      assert.equal(settings.customRadius, true);
    });
  });

  describe('titleProperty', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: LabelViewSettings = LabelViewSettings.default();

      // when
      settings.titleProperty = 'name';

      // then
      assert.equal(settings.titleProperty, 'name');
    });
  });

  describe('customTitleProperty', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: LabelViewSettings = LabelViewSettings.default();

      // when
      settings.customTitleProperty = true;

      // then
      assert.equal(settings.customTitleProperty, true);
    });
  });

  describe('colorIndex', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: LabelViewSettings = LabelViewSettings.default();

      // when
      settings.colorIndex = 5;

      // then
      assert.equal(settings.colorIndex, 5);
    });
  });

  describe('validate', (): void => {
    it('accepts positive dimensions and the lowest color index', (): void => {
      // given
      const settings: LabelViewSettings = new LabelViewSettings({
        radius: 0.5,
        customRadius: false,
        colorIndex: 0,
        titleProperty: '',
        customTitleProperty: false,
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
      const settings: LabelViewSettings = new LabelViewSettings({
        radius: 24,
        customRadius: true,
        colorIndex: 4,
        titleProperty: 'name',
        customTitleProperty: true,
      });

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
