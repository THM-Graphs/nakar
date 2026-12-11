import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LabelIndex } from './index';

describe('LabelIndex', (): void => {
  describe('add', (): void => {
    it('updates the title for a known source without duplicating that source', (): void => {
      // given
      const index: LabelIndex = new LabelIndex();
      index.add('person', 'a', null);
      index.add('person', 'b', 'Database B');
      index.add('place', 'a', null);

      // when
      index.add('person', 'a', 'Renamed A');

      // then
      assert.deepEqual(index.histogram.toRecord(), { person: 3, place: 1 });
      assert.deepEqual(index.sources('person').toRecord(), {
        a: 'Renamed A',
        b: 'Database B',
      });
      assert.deepEqual(index.sources('place').toRecord(), { a: null });
    });
    it('counts repeated labels and keeps their sources', (): void => {
      // given
      const index: LabelIndex = new LabelIndex();

      // when
      index.add('person', 'a', 'Database A');
      index.add('person', 'b', null);
      index.add('agent', 'a', 'Database A');

      // then
      assert.deepEqual(index.labels, ['agent', 'person']);
      assert.equal(index.labelCount('person'), 2);
      assert.deepEqual(index.sources('person').toRecord(), {
        a: 'Database A',
        b: null,
      });
    });
  });
  describe('remove', (): void => {
    it('preserves the source cache while a label is still present', (): void => {
      // given
      const index: LabelIndex = new LabelIndex();
      index.add('person', 'a', 'Database A');
      index.add('person', 'a', 'Database A');

      // when
      index.remove('person');

      // then
      assert.deepEqual(index.histogram.toRecord(), { person: 1 });
      assert.deepEqual(index.sources('person').toRecord(), { a: 'Database A' });
    });

    it('leaves other labels and their sources untouched', (): void => {
      // given
      const index: LabelIndex = new LabelIndex();
      index.add('person', 'a', 'Database A');
      index.add('place', 'a', 'Database A');

      // when
      index.remove('person');

      // then
      assert.deepEqual(index.histogram.toRecord(), { place: 1 });
      assert.equal(index.sources('person').size, 0);
      assert.deepEqual(index.sources('place').toRecord(), { a: 'Database A' });
    });
    it('removes counts and sources when the last label is removed', (): void => {
      // given
      const index: LabelIndex = new LabelIndex();
      index.add('person', 'a', null);
      index.add('person', 'a', null);

      // when
      index.remove('person');
      assert.equal(index.labelCount('person'), 1);
      index.remove('person');

      // then
      assert.equal(index.labelCount('person'), 0);
      assert.equal(index.sources('person').size, 0);
      assert.deepEqual(index.labels, []);
    });
    it('ignores a label that is absent', (): void => {
      // given
      const index: LabelIndex = new LabelIndex();
      index.add('person', 'a', null);

      // when
      index.remove('Unknown');

      // then
      assert.deepEqual(index.histogram.toRecord(), { person: 1 });
    });
  });

  describe('sources', (): void => {
    it('starts a new source cache when a removed label is re-added', (): void => {
      // given
      const index: LabelIndex = new LabelIndex();
      index.add('person', 'a', 'Old source');
      index.remove('person');

      // when
      index.add('person', 'b', 'New source');

      // then
      assert.equal(index.labelCount('person'), 1);
      assert.deepEqual(index.sources('person').toRecord(), { b: 'New source' });
    });
  });
});
