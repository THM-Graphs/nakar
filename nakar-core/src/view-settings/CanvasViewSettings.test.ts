import { InvalidDataError } from '../error/InvalidDataError';
import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CanvasViewSettings } from './CanvasViewSettings';

import type { ViewSettingsData } from './ViewSettingsData';

describe('CanvasViewSettings', (): void => {
  describe('constructor', (): void => {
    test('creates defaults', (): void => {
      assert.equal(
        new CanvasViewSettings().toData().growNodesBasedOnDegreeFactor,
        2,
      );
    });
    test('references supplied settings', (): void => {
      const data: ViewSettingsData = new CanvasViewSettings().toData();
      const settings: CanvasViewSettings = new CanvasViewSettings(data);
      settings.label('Person').radius = 75;
      assert.equal(data.labels['Person'].radius, 75);
    });
  });
  describe('toData', (): void => {
    test('detaches nested settings', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      const data: ViewSettingsData = settings.toData();
      data.labels['Person'].radius = 90;
      data.growNodesBasedOnDegreeFactor = 4;
      assert.equal(settings.toData().labels['Person'].radius, 40);
      assert.equal(settings.toData().growNodesBasedOnDegreeFactor, 2);
    });
  });
  describe('merge', (): void => {
    test('preserves unrelated settings and scale while copying incoming values', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('retained').radius = 70;
      settings.edge('retained').width = 9;
      const incoming: ViewSettingsData = new CanvasViewSettings().toData();
      incoming.scaleType = 'log2';
      incoming.growNodesBasedOnDegreeFactor = 5;
      const source: CanvasViewSettings = new CanvasViewSettings(incoming);
      source.label('updated').radius = 30;
      settings.merge(incoming);
      source.label('updated').radius = 40;
      assert.equal(settings.label('retained').radius, 70);
      assert.equal(settings.edge('retained').width, 9);
      assert.equal(settings.label('updated').radius, 30);
      assert.equal(settings.toData().scaleType, 'linear');
      assert.equal(settings.toData().growNodesBasedOnDegreeFactor, 5);
    });
  });
  describe('label', (): void => {
    test('chooses the least used palette color after custom assignments', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('first').colorIndex = 5;
      assert.equal(settings.label('second').colorIndex, 0);
      assert.equal(settings.label('third').colorIndex, 1);
    });
    test('creates the default label configuration', (): void => {
      assert.deepEqual(new CanvasViewSettings().label('Person'), {
        radius: 40,
        customRadius: false,
        colorIndex: 0,
        titleProperty: '',
        customTitleProperty: false,
      });
    });
    test('returns an existing mutable label configuration', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').radius = 70;
      assert.equal(settings.label('Person').radius, 70);
    });
    test('wraps palette indices after six labels', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      for (let i: number = 0; i < 6; i++) {
        settings.label(String(i));
      }
      assert.equal(settings.label('seventh').colorIndex, 0);
    });
    test('supports prototype property names', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('__proto__').radius = 70;
      assert.equal(settings.label('__proto__').radius, 70);
    });
  });
  describe('edge', (): void => {
    test('creates relationship defaults', (): void => {
      assert.deepEqual(new CanvasViewSettings().edge('OTHER'), {
        width: 2,
        customWidth: false,
        colorIndex: 0,
        customColor: false,
      });
    });
    test('returns an existing mutable relationship configuration', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.edge('KNOWS').width = 5;
      assert.equal(settings.edge('KNOWS').width, 5);
    });
    test('supports prototype property names', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.edge('__proto__').width = 5;
      assert.equal(settings.edge('__proto__').width, 5);
    });
  });
  describe('setFactor', (): void => {
    test('clamps the lower bound for grow', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.setFactor('grow', 0);
      assert.equal(settings.toData().growNodesBasedOnDegreeFactor, 1);
      assert.equal(settings.toData().growNodesBasedOnDegree, true);
    });
    test('clamps the upper bound for grow', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.setFactor('grow', 2000);
      assert.equal(settings.toData().growNodesBasedOnDegreeFactor, 1000);
      assert.equal(settings.toData().growNodesBasedOnDegree, true);
    });
    test('accepts an in-range factor for grow', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.setFactor('grow', 4);
      assert.equal(settings.toData().growNodesBasedOnDegreeFactor, 4);
      assert.equal(settings.toData().growNodesBasedOnDegree, true);
    });
    test('clamps the lower bound for relationships', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.setFactor('relationships', 0);
      assert.equal(settings.toData().compressRelationshipsWidthFactor, 1);
    });
    test('clamps the upper bound for relationships', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.setFactor('relationships', 2000);
      assert.equal(settings.toData().compressRelationshipsWidthFactor, 1000);
    });
    test('accepts an in-range factor for relationships', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.setFactor('relationships', 4);
      assert.equal(settings.toData().compressRelationshipsWidthFactor, 4);
    });
    test('rejects NaN', (): void => {
      assert.throws((): void => {
        new CanvasViewSettings().setFactor('grow', NaN);
      }, InvalidDataError);
    });
    test('rejects Infinity', (): void => {
      assert.throws((): void => {
        new CanvasViewSettings().setFactor('grow', Infinity);
      }, InvalidDataError);
    });
    test('rejects -Infinity', (): void => {
      assert.throws((): void => {
        new CanvasViewSettings().setFactor('grow', -Infinity);
      }, InvalidDataError);
    });
  });
  describe('title', (): void => {
    test('resolves conflicting labels in alphabetical order', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Z').customTitleProperty = true;
      settings.label('Z').titleProperty = 'z';
      settings.label('A').customTitleProperty = true;
      settings.label('A').titleProperty = 'a';
      assert.equal(
        settings.title(
          TestHarness.node('n', {
            labels: ['Z', 'A'],
            properties: { a: 'first', z: 'last' },
          }),
        ),
        'first',
      );
    });
    test('uses the cluster labels for a cluster title', (): void => {
      assert.equal(
        new CanvasViewSettings().title(
          TestHarness.node('a', { compressed: ['1', '2'] }),
        ),
        'Person Cluster',
      );
    });
    test('uses the default name property', (): void => {
      assert.equal(new CanvasViewSettings().title(TestHarness.node('a')), 'a');
    });
    test('prefers label over name', (): void => {
      assert.equal(
        new CanvasViewSettings().title(
          TestHarness.node('a', {
            properties: { label: 'Label', name: 'Name' },
          }),
        ),
        'Label',
      );
    });
    test('uses another non-empty string property as fallback', (): void => {
      assert.equal(
        new CanvasViewSettings().title(
          TestHarness.node('a', { properties: { custom: 'Caption' } }),
        ),
        'Caption',
      );
    });
    test('falls back to labels when no string property is usable', (): void => {
      assert.equal(
        new CanvasViewSettings().title(
          TestHarness.node('a', {
            properties: { nested: {}, nullable: null, custom: false },
          }),
        ),
        'Person',
      );
    });
    test('handles a configured title', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customTitleProperty = true;
      settings.label('Person').titleProperty = 'chosen';
      assert.equal(
        settings.title(
          TestHarness.node('a', { properties: { chosen: 'Caption' } }),
        ),
        'Caption',
      );
    });
    test('uses the first non-blank configured property unless the exact key exists', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customTitleProperty = true;
      settings.label('Person').titleProperty = 'prefLabel, label, name';
      assert.equal(
        settings.title(
          TestHarness.node('a', {
            properties: { prefLabel: '  ', label: 'Bezeichnung', name: 'Name' },
          }),
        ),
        'Bezeichnung',
      );
      assert.equal(
        settings.title(
          TestHarness.node('b', {
            properties: {
              [settings.label('Person').titleProperty]: 'Exact',
              prefLabel: 'First',
            },
          }),
        ),
        'Exact',
      );
    });
    test('handles a whitespace-only title', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customTitleProperty = true;
      settings.label('Person').titleProperty = 'chosen';
      assert.equal(
        settings.title(TestHarness.node('a', { properties: { chosen: '  ' } })),
        '',
      );
    });
    test('handles a numeric title', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customTitleProperty = true;
      settings.label('Person').titleProperty = 'chosen';
      assert.equal(
        settings.title(TestHarness.node('a', { properties: { chosen: 0 } })),
        '',
      );
    });
    test('handles a null title', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customTitleProperty = true;
      settings.label('Person').titleProperty = 'chosen';
      assert.equal(
        settings.title(TestHarness.node('a', { properties: { chosen: null } })),
        '',
      );
    });
    test('handles a missing title', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customTitleProperty = true;
      settings.label('Person').titleProperty = 'chosen';
      assert.equal(
        settings.title(TestHarness.node('a', { properties: {} })),
        '',
      );
    });
  });
  describe('radius', (): void => {
    test('uses the last alphabetical custom radius independently of input order', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Z').customRadius = true;
      settings.label('Z').radius = 90;
      settings.label('A').customRadius = true;
      settings.label('A').radius = 20;
      assert.equal(
        settings.radius(TestHarness.node('n', { labels: ['Z', 'A'] }), 0, 0, 0),
        90,
      );
    });
    test('uses the default radius when degree scaling is disabled', (): void => {
      assert.equal(
        new CanvasViewSettings().radius(TestHarness.node('a'), 0, 0, 1),
        40,
      );
    });
    test('uses a custom label radius', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customRadius = true;
      settings.label('Person').radius = 20;
      assert.equal(settings.radius(TestHarness.node('a'), 1, 1, 2), 20);
    });
    test('avoids scaling a graph with equal degrees', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.setFactor('grow', 3);
      assert.equal(settings.radius(TestHarness.node('a'), 1, 1, 1), 40);
    });
    test('scales degrees with linear', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customRadius = true;
      settings.label('Person').radius = 20;
      settings.setFactor('grow', 3);
      const data: ViewSettingsData = settings.toData();
      data.scaleType = 'linear';
      assert.equal(
        new CanvasViewSettings(data).radius(TestHarness.node('a'), 8, 2, 8),
        60,
      );
    });
    test('scales degrees with log2', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customRadius = true;
      settings.label('Person').radius = 20;
      settings.setFactor('grow', 3);
      const data: ViewSettingsData = settings.toData();
      data.scaleType = 'log2';
      assert.equal(
        new CanvasViewSettings(data).radius(TestHarness.node('a'), 8, 2, 8),
        60,
      );
    });
    test('scales degrees with logn', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customRadius = true;
      settings.label('Person').radius = 20;
      settings.setFactor('grow', 3);
      const data: ViewSettingsData = settings.toData();
      data.scaleType = 'logn';
      assert.equal(
        new CanvasViewSettings(data).radius(TestHarness.node('a'), 8, 2, 8),
        60,
      );
    });
    test('scales degrees with log10', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person').customRadius = true;
      settings.label('Person').radius = 20;
      settings.setFactor('grow', 3);
      const data: ViewSettingsData = settings.toData();
      data.scaleType = 'log10';
      assert.equal(
        new CanvasViewSettings(data).radius(TestHarness.node('a'), 8, 2, 8),
        60,
      );
    });
  });
  describe('edgeWidth', (): void => {
    test('uses the minimum width for an individual relationship', (): void => {
      assert.equal(
        new CanvasViewSettings().edgeWidth(TestHarness.edge('single'), 1, 4),
        2,
      );
    });
    test('scales a cluster by its represented relationships', (): void => {
      assert.equal(
        new CanvasViewSettings().edgeWidth(
          TestHarness.edge('cluster', 'a', 'b', {
            compressed: ['1', '2', '3', '4'],
          }),
          1,
          4,
        ),
        20,
      );
    });
    test('honors custom widths with equal representation bounds', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.edge('KNOWS').customWidth = true;
      settings.edge('KNOWS').width = 5;
      assert.equal(settings.edgeWidth(TestHarness.edge('single'), 1, 1), 5);
    });
  });
  describe('validate', (): void => {
    test('accepts valid label and relationship settings', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      assert.doesNotThrow((): void => {
        settings.validate();
      });
    });
    test('rejects a non-finite growth factor', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.growNodesBasedOnDegreeFactor = NaN;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a growth factor below one', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.growNodesBasedOnDegreeFactor = 0;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects an excessive cluster factor', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.compressRelationshipsWidthFactor = 1001;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a non-finite radius', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.labels['Person'].radius = NaN;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a non-positive radius', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.labels['Person'].radius = 0;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a negative node color', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.labels['Person'].colorIndex = -1;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a node color above the palette', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.labels['Person'].colorIndex = 6;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a fractional node color', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.labels['Person'].colorIndex = 0.5;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a non-finite relationship width', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.edges['KNOWS'].width = Infinity;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a non-positive relationship width', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.edges['KNOWS'].width = 0;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a fractional relationship color', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.edges['KNOWS'].colorIndex = 0.5;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a negative relationship color', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.edges['KNOWS'].colorIndex = -1;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
    test('rejects a relationship color above the palette', (): void => {
      const settings: CanvasViewSettings = new CanvasViewSettings();
      settings.label('Person');
      settings.edge('KNOWS');
      const data: ViewSettingsData = settings.toData();
      data.edges['KNOWS'].colorIndex = 6;
      assert.throws((): void => {
        new CanvasViewSettings(data).validate();
      }, InvalidDataError);
    });
  });
});
