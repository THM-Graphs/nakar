import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CanvasError } from './CanvasError';
import { NotFoundError } from './NotFoundError';

describe('NotFoundError', (): void => {
  describe('constructor', (): void => {
    test('preserves the message and exposes its concrete type and stable code', (): void => {
      const error: NotFoundError = new NotFoundError('message');
      assert.equal(error.message, 'message');
      assert.equal(error.code, 'not-found');
      assert.equal(error.name, 'NotFoundError');
      assert.ok(error instanceof NotFoundError);
      assert.ok(error instanceof CanvasError);
      assert.ok(error instanceof Error);
    });
  });
});
