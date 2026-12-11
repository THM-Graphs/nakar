import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Note, NoteAuthor, NoteNodeReference } from './index';

describe('Note', (): void => {
  describe('fromPlain', (): void => {
    it('restores references and the author', (): void => {
      // given
      const plain: ReturnType<Note['toPlain']> = {
        id: 'note',
        content: 'Observation',
        nodes: [
          {
            id: 'n',
            sourceId: 'db',
            nativeId: '42',
            title: 'Ada',
            labels: ['Person'],
          },
        ],
        author: { id: 'author', username: 'ada' },
        dateTime: new Date('2026-01-01T00:00:00Z'),
      };

      // when
      const note: Note = Note.fromPlain(plain);

      // then
      assert.ok(note.author instanceof NoteAuthor);
      assert.ok(note.nodes.toArray()[0] instanceof NoteNodeReference);
      assert.deepEqual(Note.schema.parse(note.toPlain()), plain);
    });
    it('preserves an absent author and timestamp', (): void => {
      // given
      const plain: ReturnType<Note['toPlain']> = {
        id: 'note',
        content: '',
        nodes: [],
        author: null,
        dateTime: null,
      };

      // when
      const note: Note = Note.fromPlain(plain);

      // then
      assert.equal(note.author, null);
      assert.equal(note.dateTime, null);
      assert.deepEqual(Note.schema.parse(note.toPlain()), plain);
    });
  });
  describe('copy', (): void => {
    it('keeps node labels independent', (): void => {
      // given
      const note: Note = Note.fromPlain({
        id: 'note',
        content: '',
        nodes: [
          {
            id: 'n',
            sourceId: 'db',
            nativeId: '42',
            title: 'Ada',
            labels: ['Person'],
          },
        ],
        author: null,
        dateTime: null,
      });

      // when
      const copied: Note = note.copy();
      copied.nodes.toArray()[0].labels.push('Author');

      // then
      assert.deepEqual(note.nodes.toArray()[0].labels, ['Person']);
    });
  });
});
