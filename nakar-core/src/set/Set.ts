/** Set with transformation and copy helpers. */
// eslint-disable-next-line no-restricted-globals
export class SSet<T> extends Set<T> {
  /** Copies an existing set into an `SSet`. */
  public static upgrade<T>(old: Set<T>): SSet<T> {
    const s: SSet<T> = new SSet<T>();

    for (const entry of old.values()) {
      s.add(entry);
    }

    return s;
  }

  /** Returns the values in insertion order. */
  public toArray(): T[] {
    return [...this.values()];
  }

  /** Returns a shallow copy. */
  public copy(): SSet<T> {
    return new SSet<T>(this);
  }

  /** Returns the union of both sets as a new set. */
  public byMerging(other: SSet<T>): SSet<T> {
    const result: SSet<T> = this.copy();
    for (const value of other) {
      result.add(value);
    }
    return result;
  }

  /** Folds values into an accumulator in insertion order. */
  public reduce<U>(callback: (akku: U, next: T) => U, start: U): U {
    let accumulator: U = start;
    for (const value of this) {
      accumulator = callback(accumulator, value);
    }
    return accumulator;
  }

  /** Returns a new set containing the matching values. */
  public filter(callback: (element: T) => boolean): SSet<T> {
    const result: SSet<T> = new SSet<T>();
    for (const value of this) {
      if (callback(value)) {
        result.add(value);
      }
    }
    return result;
  }

  /** Awaits each transformation in sequence and collects distinct results. */
  public async asyncMap<U>(cb: (element: T) => Promise<U>): Promise<SSet<U>> {
    const n: SSet<U> = new SSet<U>();
    for (const el of this) {
      n.add(await cb(el));
    }
    return n;
  }

  /** Returns a copy that includes the supplied value. */
  public byAdding(value: T): SSet<T> {
    const result: SSet<T> = this.copy();
    for (const oldValues of this) {
      result.add(oldValues);
    }
    result.add(value);
    return result;
  }

  /** Awaits each transformation in sequence and collects the results in an array. */
  public async asyncFlatMap<V>(mapper: (value: T) => Promise<V>): Promise<V[]> {
    const n: V[] = [];
    for (const el of this) {
      n.push(await mapper(el));
    }
    return n;
  }

  /** Transforms values into an array in insertion order. */
  public toArrayBy<V>(mapper: (value: T) => V): V[] {
    const n: V[] = [];
    for (const el of this) {
      n.push(mapper(el));
    }
    return n;
  }

  /** Returns the first matching value or `null`. */
  public find(filter: (element: T) => boolean): T | null {
    for (const value of this) {
      if (filter(value)) {
        return value;
      }
    }
    return null;
  }

  /** Transforms values into a set of distinct results. */
  public map<U>(cb: (element: T) => U): SSet<U> {
    const n: SSet<U> = new SSet<U>();
    for (const el of this) {
      n.add(cb(el));
    }
    return n;
  }

  /** Returns the values common to both sets. */
  public toIntersection(other: SSet<T>): SSet<T> {
    // eslint-disable-next-line no-restricted-properties
    return SSet.upgrade(this.intersection(other));
  }

  /** Checks whether both sets contain the same values. */
  public isEqual(other: SSet<T>): boolean {
    return (
      this.size === other.size &&
      [...this].every((value: T): boolean => other.has(value))
    );
  }
}
