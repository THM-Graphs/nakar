/** Map with transformation and copy helpers. */
// eslint-disable-next-line no-restricted-globals
export class SMap<K extends string | number | symbol, V> extends Map<K, V> {
  /** Creates a map from enumerable string keys in a record. */
  public static fromRecord<K extends string | number | symbol, V>(
    record: Record<K, V>,
  ): SMap<K, V> {
    const map: SMap<K, V> = new SMap<K, V>();
    for (const key in record) {
      map.set(key, record[key]);
    }
    return map;
  }

  /** Returns a new map containing the matching entries. */
  public filter(callback: (value: V, key: K) => boolean): SMap<K, V> {
    const filteredMap: SMap<K, V> = new SMap<K, V>();
    for (const [key, value] of this) {
      if (callback(value, key)) {
        filteredMap.set(key, value);
      }
    }
    return filteredMap;
  }

  /** Transforms values in insertion order while preserving keys. */
  public map<U>(callback: (value: V, key: K, index: number) => U): SMap<K, U> {
    const mappedMap: SMap<K, U> = new SMap<K, U>();
    let index: number = 0;
    for (const [key, value] of this.entries()) {
      mappedMap.set(key, callback(value, key, index));
      index += 1;
    }
    return mappedMap;
  }

  /** Folds entries into an accumulator in insertion order. */
  public reduce<U>(callback: (akku: U, key: K, value: V) => U, start: U): U {
    let s: U = start;
    for (const [key, value] of this.entries()) {
      s = callback(s, key, value);
    }
    return s;
  }

  /** Converts entries to object properties. */
  public toRecord(): Record<K, V> {
    return this.reduce<Record<K, V>>(
      (akku: Record<K, V>, key: K, value: V): Record<K, V> => {
        return {
          ...akku,
          [key]: value,
        };
      },
      // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
      {} as Record<K, V>,
    );
  }

  /** Returns the entries in insertion order. */
  public toArray(): [K, V][] {
    return Array.from(this.entries());
  }

  /** Returns the values in insertion order. */
  public toValueArray(): V[] {
    return Array.from(this.values());
  }

  /** Returns the keys in insertion order. */
  public toKeyArray(): K[] {
    return Array.from(this.keys());
  }

  /** Returns a shallow copy. */
  public copy(): SMap<K, V> {
    return new SMap<K, V>(this);
  }

  /** Returns a copy with the given key set to the supplied value. */
  public bySetting(key: K, value: V): SMap<K, V> {
    const newMap: SMap<K, V> = this.copy();
    newMap.set(key, value);
    return newMap;
  }

  /** Returns the first matching entry or `null`. */
  public find(search: (entry: [K, V]) => boolean): [K, V] | null {
    for (const entry of this.entries()) {
      if (search(entry)) {
        return entry;
      }
    }
    return null;
  }

  /** Awaits each value transformation in sequence and preserves the keys. */
  public async asyncMap<T>(
    mapper: (key: K, value: V) => Promise<T>,
  ): Promise<SMap<K, T>> {
    const n: SMap<K, T> = new SMap<K, T>();
    for (const el of this) {
      n.set(el[0], await mapper(el[0], el[1]));
    }
    return n;
  }

  /** Awaits each entry transformation in sequence and collects the results. */
  public async asyncToArray<T>(
    mapper: (key: K, value: V) => Promise<T>,
  ): Promise<T[]> {
    const n: T[] = [];
    for (const el of this) {
      n.push(await mapper(el[0], el[1]));
    }
    return n;
  }

  /** Merges two maps, giving the other map precedence for duplicate keys. */
  public byMergingAndOverwritingWith(other: SMap<K, V>): SMap<K, V> {
    const n: SMap<K, V> = new SMap<K, V>();
    for (const oldEntry of this.entries()) {
      n.set(oldEntry[0], oldEntry[1]);
    }
    for (const newEntry of other.entries()) {
      n.set(newEntry[0], newEntry[1]);
    }
    return n;
  }
}
