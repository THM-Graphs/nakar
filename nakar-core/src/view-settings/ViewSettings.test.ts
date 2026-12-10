import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SMap } from 'nakar-core/map';
import {
  EdgeViewSettings,
  LabelViewSettings,
  ViewSettings,
  type ViewSettingsPlain,
  ViewSettingsError,
} from './index';

describe('ViewSettings', (): void => {
  describe('schema', (): void => {
    it('rejects a string color index in label settings', (): void => {
      // given
      const plain: unknown = { labelSettings: { person: { colorIndex: '3' } } };

      // then
      assert.equal(ViewSettings.schema.safeParse(plain).success, false);
    });

    it('rejects an out-of-range color index in edge settings', (): void => {
      // given
      const plain: unknown = { edgeSettings: { knows: { colorIndex: 6 } } };

      // then
      assert.equal(ViewSettings.schema.safeParse(plain).success, false);
    });
  });

  describe('fromPlain', (): void => {
    it('fills missing globals and nested values with defaults', (): void => {
      // given
      const plain: ViewSettingsPlain = {
        labelSettings: { person: { colorIndex: 3 } },
        edgeSettings: { knows: { customWidth: true } },
      };

      // when
      const actual: ViewSettings = ViewSettings.fromPlain(plain);

      // then
      assert.deepEqual(actual.toPlain(), {
        ...ViewSettings.default().toPlain(),
        labelSettings: {
          person: { ...LabelViewSettings.default().toPlain(), colorIndex: 3 },
        },
        edgeSettings: {
          knows: { ...EdgeViewSettings.default().toPlain(), customWidth: true },
        },
      });
    });

    it('rejects a persisted value outside the runtime range', (): void => {
      // given
      const plain: ViewSettingsPlain = {
        edgeSettings: { knows: { width: 0 } },
      };

      // then
      assert.throws(
        (): ViewSettings => ViewSettings.fromPlain(plain),
        ViewSettingsError,
      );
    });
  });

  describe('toPlain', (): void => {
    it('round-trips the persisted records without losing any settings', (): void => {
      // given
      const plain: ViewSettingsPlain = {
        compressRelationshipsWidthFactor: 25,
        growNodesBasedOnDegree: true,
        growNodesBasedOnDegreeFactor: 4,
        scaleType: 'log2',
        labelSettings: {
          person: {
            radius: 25,
            customRadius: true,
            colorIndex: 5,
            titleProperty: 'name',
            customTitleProperty: true,
          },
        },
        edgeSettings: {
          knows: {
            width: 7,
            customWidth: true,
            colorIndex: 4,
            customColor: true,
          },
        },
      };

      // when
      const actual: ViewSettingsPlain = ViewSettings.fromPlain(
        ViewSettings.schema.parse(plain),
      ).toPlain();

      // then
      assert.deepEqual(actual, plain);
    });
  });

  describe('constructor', (): void => {
    it('rejects an out-of-range global factor', (): void => {
      // given
      const factor: number = 0;

      // when
      const create = (): ViewSettings =>
        new ViewSettings({
          compressRelationshipsWidthFactor: factor,
          growNodesBasedOnDegree: false,
          growNodesBasedOnDegreeFactor: 2,
          scaleType: 'linear',
          labelSettings: new SMap<string, LabelViewSettings>(),
          edgeSettings: new SMap<string, EdgeViewSettings>(),
        });

      // then
      assert.throws(create, ViewSettingsError);
    });
  });

  describe('growNodesBasedOnDegreeFactor', (): void => {
    it('retains the last valid factor after a rejected update', (): void => {
      // given
      const settings: ViewSettings = ViewSettings.default();
      settings.growNodesBasedOnDegreeFactor = 5;

      // then
      assert.throws((): void => {
        settings.growNodesBasedOnDegreeFactor = Number.POSITIVE_INFINITY;
      }, ViewSettingsError);
      assert.equal(settings.growNodesBasedOnDegreeFactor, 5);
    });

    it('rejects a node growth factor below the lower limit', (): void => {
      // given
      const settings: ViewSettings = ViewSettings.default();

      // then
      assert.throws((): void => {
        settings.growNodesBasedOnDegreeFactor = 0;
      }, ViewSettingsError);
      assert.equal(settings.growNodesBasedOnDegreeFactor, 2);
    });

    it('rejects a node growth factor above the upper limit', (): void => {
      // given
      const settings: ViewSettings = ViewSettings.default();

      // then
      assert.throws((): void => {
        settings.growNodesBasedOnDegreeFactor = 1001;
      }, ViewSettingsError);
      assert.equal(settings.growNodesBasedOnDegreeFactor, 2);
    });
  });

  describe('mergedWith', (): void => {
    it('merges both maps with incoming entries winning and copies their settings', (): void => {
      // given
      const current: ViewSettings = ViewSettings.default();
      current.scaleType = 'log2';
      current.getEdgeSettings('old edge').width = 4;
      current.getEdgeSettings('shared edge').width = 5;
      current.getLabelSettings('old label').radius = 21;
      current.getLabelSettings('shared label').radius = 22;
      const incoming: ViewSettings = ViewSettings.default();
      incoming.compressRelationshipsWidthFactor = 25;
      incoming.getEdgeSettings('new edge').width = 6;
      incoming.getEdgeSettings('shared edge').width = 7;
      incoming.getLabelSettings('new label').radius = 31;
      incoming.getLabelSettings('shared label').radius = 32;

      // when
      const merged: ViewSettings = current.mergedWith(incoming);

      // then
      assert.equal(merged.scaleType, 'log2');
      assert.equal(merged.compressRelationshipsWidthFactor, 25);
      assert.deepEqual(merged.edgeSettings.toKeyArray(), [
        'old edge',
        'shared edge',
        'new edge',
      ]);
      assert.deepEqual(merged.labelSettings.toKeyArray(), [
        'old label',
        'shared label',
        'new label',
      ]);
      const edge: EdgeViewSettings = merged.getEdgeSettings('shared edge');
      const label: LabelViewSettings = merged.getLabelSettings('shared label');
      assert.equal(edge.width, 7);
      assert.equal(label.radius, 32);
      edge.width = 8;
      label.radius = 33;
      assert.equal(incoming.getEdgeSettings('shared edge').width, 7);
      assert.equal(incoming.getLabelSettings('shared label').radius, 32);
      assert.equal(current.getEdgeSettings('shared edge').width, 5);
      assert.equal(current.getLabelSettings('shared label').radius, 22);
    });
  });

  describe('default', (): void => {
    it('creates separate instances with the expected defaults', (): void => {
      // given
      const existing: ViewSettings = ViewSettings.default();
      existing.getLabelSettings('existing');

      // when
      const actual: ViewSettings = ViewSettings.default();

      // then
      assert.equal(actual.compressRelationshipsWidthFactor, 10);
      assert.equal(actual.growNodesBasedOnDegree, false);
      assert.equal(actual.growNodesBasedOnDegreeFactor, 2);
      assert.equal(actual.scaleType, 'linear');
      assert.equal(actual.edgeSettings.size, 0);
      assert.equal(actual.labelSettings.size, 0);
    });
  });

  describe('compressRelationshipsWidthFactor', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: ViewSettings = ViewSettings.default();

      // when
      settings.compressRelationshipsWidthFactor = 1000;

      // then
      assert.equal(settings.compressRelationshipsWidthFactor, 1000);
    });

    it('rejects values above the upper limit', (): void => {
      // given
      const settings: ViewSettings = ViewSettings.default();
      settings.compressRelationshipsWidthFactor = 1000;

      // then
      assert.throws((): void => {
        settings.compressRelationshipsWidthFactor = 1001;
      }, ViewSettingsError);
      assert.equal(settings.compressRelationshipsWidthFactor, 1000);
    });

    it('rejects nonfinite values', (): void => {
      // given
      const settings: ViewSettings = ViewSettings.default();

      // then
      assert.throws((): void => {
        settings.compressRelationshipsWidthFactor = Number.NaN;
      }, ViewSettingsError);
      assert.equal(settings.compressRelationshipsWidthFactor, 10);
    });
  });

  describe('growNodesBasedOnDegree', (): void => {
    it('stores the supplied value', (): void => {
      // given
      const settings: ViewSettings = ViewSettings.default();

      // when
      settings.growNodesBasedOnDegree = true;

      // then
      assert.equal(settings.growNodesBasedOnDegree, true);
    });
  });

  describe('getLabelSettings', (): void => {
    it('assigns the least-used color and reuses an existing settings entry', (): void => {
      // given
      const canvas: ViewSettings = ViewSettings.default();
      const first: LabelViewSettings = canvas.getLabelSettings('first');
      first.radius = 25;

      // when
      const second: LabelViewSettings = canvas.getLabelSettings('second');
      const repeated: LabelViewSettings = canvas.getLabelSettings('first');

      // then
      assert.equal(first.colorIndex, 0);
      assert.equal(second.colorIndex, 1);
      assert.equal(repeated, first);
      assert.equal(repeated.radius, 25);
    });
  });

  describe('getEdgeSettings', (): void => {
    it('reuses settings for the same key and initializes a new key with defaults', (): void => {
      // given
      const canvas: ViewSettings = ViewSettings.default();
      const first: EdgeViewSettings = canvas.getEdgeSettings('first');
      first.width = 4;

      // when
      const second: EdgeViewSettings = canvas.getEdgeSettings('second');
      const repeated: EdgeViewSettings = canvas.getEdgeSettings('first');

      // then
      assert.equal(second.width, 2);
      assert.equal(repeated, first);
      assert.equal(repeated.width, 4);
    });
  });

  describe('labelSettings', (): void => {
    it('copies the map on assignment and access', (): void => {
      // given
      const canvas: ViewSettings = ViewSettings.default();
      const supplied: SMap<string, LabelViewSettings> = new SMap<
        string,
        LabelViewSettings
      >();
      const entry: LabelViewSettings = LabelViewSettings.default();
      supplied.set('kept', entry);

      // when
      canvas.labelSettings = supplied;
      supplied.clear();
      const retrieved: SMap<string, LabelViewSettings> = canvas.labelSettings;
      retrieved.clear();

      // then
      assert.equal(canvas.labelSettings.size, 1);
      assert.equal(canvas.labelSettings.get('kept'), entry);
    });
  });

  describe('edgeSettings', (): void => {
    it('copies the map on assignment and access', (): void => {
      // given
      const canvas: ViewSettings = ViewSettings.default();
      const supplied: SMap<string, EdgeViewSettings> = new SMap<
        string,
        EdgeViewSettings
      >();
      const entry: EdgeViewSettings = EdgeViewSettings.default();
      supplied.set('kept', entry);

      // when
      canvas.edgeSettings = supplied;
      supplied.clear();
      const retrieved: SMap<string, EdgeViewSettings> = canvas.edgeSettings;
      retrieved.clear();

      // then
      assert.equal(canvas.edgeSettings.size, 1);
      assert.equal(canvas.edgeSettings.get('kept'), entry);
    });
  });

  describe('validate', (): void => {
    it('accepts both inclusive factor boundaries', (): void => {
      // given
      const settings: ViewSettings = new ViewSettings({
        compressRelationshipsWidthFactor: 1,
        growNodesBasedOnDegree: false,
        growNodesBasedOnDegreeFactor: 1000,
        scaleType: 'linear',
        labelSettings: new SMap<string, LabelViewSettings>(),
        edgeSettings: new SMap<string, EdgeViewSettings>(),
      });

      // then
      assert.doesNotThrow((): void => {
        settings.validate();
      });
    });
  });
});
