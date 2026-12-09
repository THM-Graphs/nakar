import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ConfigureViewAction } from './ConfigureViewAction';

import type { ViewSettingsData } from '../view-settings/ViewSettingsData';

describe('ConfigureViewAction', (): void => {
  describe('apply', (): void => {
    test('applies setGrowNodesBasedOnDegree', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new ConfigureViewAction({
        type: 'setGrowNodesBasedOnDegree',
        factor: 4,
      }).apply(c.context);
      const settings: ViewSettingsData = c.context.finish().viewSettings;
      assert.equal(settings.growNodesBasedOnDegree, true);
      assert.equal(settings.growNodesBasedOnDegreeFactor, 4);
    });
    test('applies setRelationshipClusterSize', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new ConfigureViewAction({
        type: 'setRelationshipClusterSize',
        factor: 20,
      }).apply(c.context);
      const settings: ViewSettingsData = c.context.finish().viewSettings;
      assert.equal(settings.compressRelationshipsWidthFactor, 20);
    });
    test('applies setNodeColor', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new ConfigureViewAction({
        type: 'setNodeColor',
        label: 'Person',
        colorIndex: 3,
      }).apply(c.context);
      const settings: ViewSettingsData = c.context.finish().viewSettings;
      assert.equal(settings.labels['Person'].colorIndex, 3);
    });
    test('applies setNodeRadius', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new ConfigureViewAction({
        type: 'setNodeRadius',
        label: 'Person',
        radius: 50,
      }).apply(c.context);
      const settings: ViewSettingsData = c.context.finish().viewSettings;
      assert.equal(settings.labels['Person'].radius, 50);
      assert.equal(settings.labels['Person'].customRadius, true);
    });
    test('applies setNodeTitleProperty', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new ConfigureViewAction({
        type: 'setNodeTitleProperty',
        label: 'Person',
        property: 'name',
      }).apply(c.context);
      const settings: ViewSettingsData = c.context.finish().viewSettings;
      assert.equal(settings.labels['Person'].titleProperty, 'name');
      assert.equal(settings.labels['Person'].customTitleProperty, true);
    });
    test('applies setRelationshipColor', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new ConfigureViewAction({
        type: 'setRelationshipColor',
        edgeType: 'KNOWS',
        colorIndex: 2,
      }).apply(c.context);
      const settings: ViewSettingsData = c.context.finish().viewSettings;
      assert.equal(settings.edges['KNOWS'].colorIndex, 2);
      assert.equal(settings.edges['KNOWS'].customColor, true);
    });
    test('applies setRelationshipWidth', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      new ConfigureViewAction({
        type: 'setRelationshipWidth',
        edgeType: 'KNOWS',
        width: 7,
      }).apply(c.context);
      const settings: ViewSettingsData = c.context.finish().viewSettings;
      assert.equal(settings.edges['KNOWS'].width, 7);
      assert.equal(settings.edges['KNOWS'].customWidth, true);
    });
  });
  describe('constructor', (): void => {
    test('accepts its initial data and collaborators', (): void => {
      const instance: ConfigureViewAction = new ConfigureViewAction({
        type: 'setGrowNodesBasedOnDegree',
        factor: 4,
      });
      assert.ok(instance instanceof ConfigureViewAction);
    });
  });
});
