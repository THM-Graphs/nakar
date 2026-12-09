import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { SetViewSettingsAction } from './SetViewSettingsAction';

import type { ViewSettingsData } from '../view-settings/ViewSettingsData';

describe('SetViewSettingsAction', (): void => {
  describe('apply', (): void => {
    test('detaches the supplied settings before using them', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      const settings: ViewSettingsData = c.context.settings.toData();
      settings.growNodesBasedOnDegreeFactor = 9;
      new SetViewSettingsAction(settings).apply(c.context);
      settings.growNodesBasedOnDegreeFactor = 4;
      assert.equal(c.context.settings.toData().growNodesBasedOnDegreeFactor, 9);
    });
    test('resets existing settings to defaults', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      const settings: ViewSettingsData = c.context.settings.toData();
      settings.growNodesBasedOnDegreeFactor = 9;
      new SetViewSettingsAction(settings).apply(c.context);
      new SetViewSettingsAction().apply(c.context);
      assert.equal(c.context.settings.toData().growNodesBasedOnDegreeFactor, 2);
    });
  });
  describe('constructor', (): void => {
    test('accepts its initial data and collaborators', (): void => {
      const c: ReturnType<typeof TestHarness.context> = TestHarness.context();
      const settings: ViewSettingsData = c.context.settings.toData();
      settings.growNodesBasedOnDegreeFactor = 9;
      const instance: SetViewSettingsAction = new SetViewSettingsAction(
        settings,
      );
      assert.ok(instance instanceof SetViewSettingsAction);
    });
  });
});
