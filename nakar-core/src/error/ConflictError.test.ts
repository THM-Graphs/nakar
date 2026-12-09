import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CanvasError } from './CanvasError';
import { ConflictError } from './ConflictError';

describe('ConflictError', (): void => {
  describe('constructor', (): void => {
    test('preserves the message and exposes its concrete type and stable code', (): void => {
      const error: ConflictError = new ConflictError('message');
      assert.equal(error.message, 'message');
      assert.equal(error.code, 'conflict');
      assert.equal(error.name, 'ConflictError');
      assert.ok(error instanceof ConflictError);
      assert.ok(error instanceof CanvasError);
      assert.ok(error instanceof Error);
    });
  });
});
