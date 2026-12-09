import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { User } from './User';

import type { UserData } from './UserData';

describe('User', (): void => {
  describe('constructor', (): void => {
    test('references the supplied identity data', (): void => {
      const data: UserData = TestHarness.user().toData();
      const actor: User = new User(data);
      data.username = 'changed';
      assert.equal(actor.toData().username, 'changed');
    });
  });
  describe('toData', (): void => {
    test('detaches nested cursor and identity data', (): void => {
      const data: UserData = TestHarness.user().toData();
      data.position = { x: 1, y: 2 };
      const actor: User = new User(data);
      const snapshot: UserData = actor.toData();
      assert.ok(snapshot.position);
      snapshot.position.x = 9;
      snapshot.username = 'changed';
      assert.equal(data.position.x, 1);
      assert.notEqual(data.username, 'changed');
    });
  });
});
