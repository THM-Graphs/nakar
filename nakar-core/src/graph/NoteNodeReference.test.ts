import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NoteNodeReference } from './index';

describe('NoteNodeReference', (): void => {
  describe('toPlain', (): void => {
    it('preserves source identity and display fields', (): void => {
      // given
      const plain: ReturnType<NoteNodeReference['toPlain']> = {
        id: 'n',
        sourceId: 'db',
        nativeId: '42',
        title: 'Ada',
        labels: ['Person'],
      };

      // when
      const actual: ReturnType<NoteNodeReference['toPlain']> =
        NoteNodeReference.fromPlain(plain).toPlain();

      // then
      assert.deepEqual(actual, plain);
    });
  });
  describe('copy', (): void => {
    it('keeps label changes local to the copy', (): void => {
      // given
      const reference: NoteNodeReference = new NoteNodeReference({
        id: 'n',
        sourceId: 'db',
        nativeId: '42',
        title: 'Ada',
        labels: [],
      });

      // when
      const copied: NoteNodeReference = reference.copy();
      copied.labels.push('Person');

      // then
      assert.deepEqual(reference.labels, []);
      assert.deepEqual(copied.labels, ['Person']);
    });
  });
});
