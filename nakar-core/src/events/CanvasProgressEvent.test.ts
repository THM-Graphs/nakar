import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CanvasProgressEvent } from './CanvasProgressEvent';

describe('CanvasProgressEvent', (): void => {
  describe('constructor', (): void => {
    test('retains the canvas identity, event type and payload', (): void => {
      const event: CanvasProgressEvent = new CanvasProgressEvent(
        'canvas',
        'Loading',
        1,
      );
      assert.equal(event.canvasId, 'canvas');
      assert.equal(event.type, 'progress');
      assert.equal(event.message, 'Loading');
      assert.equal(event.pending, 1);
    });
  });
});
