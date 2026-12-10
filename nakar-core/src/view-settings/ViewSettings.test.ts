import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SMap } from '../map/Map';
import {
  EdgeViewSettings,
  LabelViewSettings,
  ViewSettings,
  ViewSettingsError,
} from './index';

describe('ViewSettings', (): void => {
  describe('constructor', (): void => {
    it('rejects an out-of-range global factor', (): void => {
      // given
      const factor: number = 0;

      // when
      const create = (): ViewSettings => new ViewSettings(factor);

      // then
      assert.throws(create, ViewSettingsError);
    });
  });

  describe('growNodesBasedOnDegreeFactor', (): void => {
    it('retains the last valid factor after a rejected update', (): void => {
      // given
      const settings: ViewSettings = new ViewSettings();
      settings.growNodesBasedOnDegreeFactor = 5;

      // then
      assert.throws((): void => {
        settings.growNodesBasedOnDegreeFactor = Number.POSITIVE_INFINITY;
      }, ViewSettingsError);
      assert.equal(settings.growNodesBasedOnDegreeFactor, 5);
    });

    it('rejects a node growth factor below the lower limit', (): void => {
      // given
      const settings: ViewSettings = new ViewSettings();

      // then
      assert.throws((): void => {
        settings.growNodesBasedOnDegreeFactor = 0;
      }, ViewSettingsError);
      assert.equal(settings.growNodesBasedOnDegreeFactor, 2);
    });

    it('rejects a node growth factor above the upper limit', (): void => {
      // given
      const settings: ViewSettings = new ViewSettings();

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
      const current: ViewSettings = new ViewSettings();
      current.scaleType = 'log2';
      current.getEdgeSettings('old edge').width = 4;
      current.getEdgeSettings('shared edge').width = 5;
      current.getLabelSettings('old label').radius = 21;
      current.getLabelSettings('shared label').radius = 22;
      const incoming: ViewSettings = new ViewSettings();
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

  describe('defaultViewSettings', (): void => {
    it('creates separate instances with the expected defaults', (): void => {
      // given
      const existing: ViewSettings = ViewSettings.defaultViewSettings();
      existing.getLabelSettings('existing');

      // when
      const actual: ViewSettings = ViewSettings.defaultViewSettings();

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
      const settings: ViewSettings = new ViewSettings();

      // when
      settings.compressRelationshipsWidthFactor = 1000;

      // then
      assert.equal(settings.compressRelationshipsWidthFactor, 1000);
    });

    it('rejects values above the upper limit', (): void => {
      // given
      const settings: ViewSettings = new ViewSettings();
      settings.compressRelationshipsWidthFactor = 1000;

      // then
      assert.throws((): void => {
        settings.compressRelationshipsWidthFactor = 1001;
      }, ViewSettingsError);
      assert.equal(settings.compressRelationshipsWidthFactor, 1000);
    });

    it('rejects nonfinite values', (): void => {
      // given
      const settings: ViewSettings = new ViewSettings();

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
      const settings: ViewSettings = new ViewSettings();

      // when
      settings.growNodesBasedOnDegree = true;

      // then
      assert.equal(settings.growNodesBasedOnDegree, true);
    });
  });

  describe('getLabelSettings', (): void => {
    it('assigns the least-used color and reuses an existing settings entry', (): void => {
      // given
      const canvas: ViewSettings = new ViewSettings();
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
      const canvas: ViewSettings = new ViewSettings();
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
      const canvas: ViewSettings = new ViewSettings();
      const supplied: SMap<string, LabelViewSettings> = new SMap<
        string,
        LabelViewSettings
      >();
      const entry: LabelViewSettings = new LabelViewSettings();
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
      const canvas: ViewSettings = new ViewSettings();
      const supplied: SMap<string, EdgeViewSettings> = new SMap<
        string,
        EdgeViewSettings
      >();
      const entry: EdgeViewSettings = new EdgeViewSettings();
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
      const settings: ViewSettings = new ViewSettings(1, false, 1000);

      // then
      assert.doesNotThrow((): void => {
        settings.validate();
      });
    });
  });
});
