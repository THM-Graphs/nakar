import { TestHarness } from '../testing/TestHarness.test';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CanvasUser } from './CanvasUser';

import type { UserData } from './UserData';

void describe('CanvasUser', (): void => {
  void describe('constructor', (): void => {
    void it('references the supplied identity data', (): void => {
      const data: UserData = TestHarness.user().toData();
      const actor: CanvasUser = new CanvasUser(data);
      data.username = 'changed';
      assert.equal(actor.toData().username, 'changed');
    });
  });
  void describe('toData', (): void => {
    void it('detaches nested cursor and identity data', (): void => {
      const data: UserData = TestHarness.user().toData();
      data.position = { x: 1, y: 2 };
      const actor: CanvasUser = new CanvasUser(data);
      const snapshot: UserData = actor.toData();
      assert.ok(snapshot.position);
      snapshot.position.x = 9;
      snapshot.username = 'changed';
      assert.equal(data.position.x, 1);
      assert.notEqual(data.username, 'changed');
    });
  });
});
