import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CanvasLifecycleEvent } from './CanvasLifecycleEvent';

describe('CanvasLifecycleEvent', (): void => {
  describe('constructor', (): void => {
    test('retains the canvas identity, event type and payload', (): void => {
      const event: CanvasLifecycleEvent = new CanvasLifecycleEvent(
        'canvas',
        'destroyed',
      );
      assert.equal(event.canvasId, 'canvas');
      assert.equal(event.type, 'lifecycle');
      assert.equal(event.action, 'destroyed');
    });
  });
});
