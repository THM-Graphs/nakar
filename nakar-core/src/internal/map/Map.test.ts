import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { SMap } from './Map';

describe('SMap', (): void => {
  describe('fromRecord', (): void => {
    test('creates map entries from record', (): void => {
      // when
      const base: SMap<string, number> = SMap.fromRecord<string, number>({
        a: 1,
        b: 2,
        c: 3,
      });

      // then
      assert.deepEqual(base.toRecord(), { a: 1, b: 2, c: 3 });
    });
  });

  describe('filter', (): void => {
    test('keeps matching entries', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);

      // when
      const filtered: SMap<string, number> = base.filter(
        (value: number): boolean => {
          return value >= 2;
        },
      );

      // then
      assert.deepEqual(filtered.toRecord(), { b: 2, c: 3 });
    });
  });

  describe('map', (): void => {
    test('transforms each entry and passes index', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);

      // when
      const mapped: SMap<string, string> = base.map(
        (value: number, key: string, index: number): string => {
          return `${key}-${index.toString()}-${(value * 10).toString()}`;
        },
      );

      // then
      assert.deepEqual(mapped.toRecord(), {
        a: 'a-0-10',
        b: 'b-1-20',
        c: 'c-2-30',
      });
    });
  });

  describe('reduce', (): void => {
    test('aggregates across entries', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);

      // when
      const reduced: number = base.reduce(
        (akku: number, key: string, value: number): number => {
          return akku + key.length + value;
        },
        0,
      );

      // then
      assert.equal(reduced, 9);
    });
  });

  describe('toRecord', (): void => {
    test('returns record representation', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['x', 7],
        ['y', 8],
      ]);

      // when
      const actual: Record<string, number> = base.toRecord();

      // then
      assert.deepEqual(actual, { x: 7, y: 8 });
    });
  });

  describe('toArray', (): void => {
    test('returns tuple entries in insertion order', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['x', 7],
        ['y', 8],
      ]);

      // when
      const actual: [string, number][] = base.toArray();

      // then
      assert.deepEqual(actual, [
        ['x', 7],
        ['y', 8],
      ]);
    });
  });

  describe('toValueArray', (): void => {
    test('returns values in insertion order', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['x', 7],
        ['y', 8],
      ]);

      // when
      const actual: number[] = base.toValueArray();

      // then
      assert.deepEqual(actual, [7, 8]);
    });
  });

  describe('toKeyArray', (): void => {
    test('returns keys in insertion order', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['x', 7],
        ['y', 8],
      ]);

      // when
      const actual: string[] = base.toKeyArray();

      // then
      assert.deepEqual(actual, ['x', 'y']);
    });
  });

  describe('copy', (): void => {
    test('returns a distinct map with same entries', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['x', 7],
        ['y', 8],
      ]);

      // when
      const copied: SMap<string, number> = base.copy();

      // then
      assert.notEqual(copied, base);
      assert.deepEqual(copied.toRecord(), { x: 7, y: 8 });
    });
  });

  describe('bySetting', (): void => {
    test('returns updated copy and keeps original unchanged', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['x', 7],
        ['y', 8],
      ]);

      // when
      const changed: SMap<string, number> = base.bySetting('z', 42);

      // then
      assert.deepEqual(changed.toRecord(), { x: 7, y: 8, z: 42 });
      assert.deepEqual(base.toRecord(), { x: 7, y: 8 });
    });

    test('overwrites existing value', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['x', 7],
        ['y', 8],
      ]);

      // when
      const changed: SMap<string, number> = base.bySetting('y', 42);

      // then
      assert.deepEqual(changed.toRecord(), { x: 7, y: 42 });
      assert.deepEqual(base.toRecord(), { x: 7, y: 8 });
    });
  });

  describe('find', (): void => {
    test('returns matching entry', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['a', 1],
        ['b', 2],
      ]);

      // when
      const found: [string, number] | null = base.find(
        (entry: [string, number]): boolean => {
          return entry[1] === 2;
        },
      );

      // then
      assert.deepEqual(found, ['b', 2]);
    });

    test('returns null when no entry matches', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['a', 1],
        ['b', 2],
      ]);

      // when
      const found: [string, number] | null = base.find(
        (entry: [string, number]): boolean => {
          return entry[0] === 'z';
        },
      );

      // then
      assert.equal(found, null);
    });
  });

  describe('asyncMap', (): void => {
    test('resolves mapped values into new map', async (): Promise<void> => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['a', 1],
        ['b', 2],
      ]);

      // when
      const asyncMapped: SMap<string, string> = await base.asyncMap(
        async (key: string, value: number): Promise<string> => {
          await Promise.resolve();
          return `${key}:${value.toString()}`;
        },
      );

      // then
      assert.deepEqual(asyncMapped.toRecord(), { a: 'a:1', b: 'b:2' });
    });
  });

  describe('asyncToArray', (): void => {
    test('resolves mapped values into array', async (): Promise<void> => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['a', 1],
        ['b', 2],
      ]);

      // when
      const asyncFlatMapped: string[] = await base.asyncToArray(
        async (key: string, value: number): Promise<string> => {
          await Promise.resolve();
          return `${key}-${value.toString()}`;
        },
      );

      // then
      assert.deepEqual(asyncFlatMapped, ['a-1', 'b-2']);
    });
  });

  describe('byMergingAndOverwritingWith', (): void => {
    test('overwrites duplicate keys with other map', (): void => {
      // given
      const base: SMap<string, number> = new SMap<string, number>([
        ['a', 1],
        ['b', 2],
      ]);
      const other: SMap<string, number> = new SMap<string, number>([
        ['b', 99],
        ['c', 3],
      ]);

      // when
      const merged: SMap<string, number> =
        base.byMergingAndOverwritingWith(other);

      // then
      assert.deepEqual(merged.toRecord(), { a: 1, b: 99, c: 3 });
    });
  });
});
