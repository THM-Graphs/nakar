import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CanvasChangedEvent } from './CanvasChangedEvent';

describe('CanvasChangedEvent', (): void => {
  describe('constructor', (): void => {
    test('retains the canvas identity, event type and payload', (): void => {
      const event: CanvasChangedEvent = new CanvasChangedEvent('canvas', [
        'graph',
      ]);
      assert.equal(event.canvasId, 'canvas');
      assert.equal(event.type, 'changed');
      assert.deepEqual(event.changes, ['graph']);
    });
  });
});
