import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NoteAuthor } from './index';

describe('NoteAuthor', (): void => {
  describe('toPlain', (): void => {
    it('preserves a missing username', (): void => {
      // given
      const author: NoteAuthor = NoteAuthor.fromPlain({
        id: 'a',
        username: null,
      });

      // when
      const actual: ReturnType<NoteAuthor['toPlain']> = author.toPlain();

      // then
      assert.deepEqual(NoteAuthor.schema.parse(actual), {
        id: 'a',
        username: null,
      });
    });
  });
  describe('copy', (): void => {
    it('creates a distinct author with the same fields', (): void => {
      // given
      const author: NoteAuthor = new NoteAuthor({ id: 'a', username: 'ada' });

      // when
      const copied: NoteAuthor = author.copy();

      // then
      assert.notEqual(copied, author);
      assert.deepEqual(copied.toPlain(), author.toPlain());
    });
  });
});
