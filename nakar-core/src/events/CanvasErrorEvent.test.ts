import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CanvasErrorEvent } from './CanvasErrorEvent';

describe('CanvasErrorEvent', (): void => {
  describe('constructor', (): void => {
    test('retains the canvas identity, event type and payload', (): void => {
      const event: CanvasErrorEvent = new CanvasErrorEvent(
        'canvas',
        new Error('test'),
      );
      assert.equal(event.canvasId, 'canvas');
      assert.equal(event.type, 'error');
      assert.ok(event.error instanceof Error);
      assert.equal(event.error.message, 'test');
    });
  });
});
