namespace FudgeCore {
  /**
   * Tracks class inheritance for editor features that discover subclasses.
   * Classes can be registered via {@link registerSubclass}, the {@link creatable} decorator,
   * or the {@link selectable} decorator.
   * 
   * @author Jonas Plotzky, HFU, 2026
   */
  export namespace ClassRegistry {
    const subclasses: WeakMap<Function, Function[]> = new WeakMap();

    /**
     * Registers a class and its ancestry for subclass lookup.
     * Called by the {@link creatable} and {@link selectable} decorators.
     */
    export function registerSubclass(_class: Function): void {
      const superclass: Function = Object.getPrototypeOf(_class);
      if (typeof superclass !== "function")
        return;

      let registered: Function[] = subclasses.get(superclass);

      if (!registered) {
        subclasses.set(superclass, registered = []);
        registerSubclass(superclass);
      }

      if (!registered.includes(_class))
        registered.push(_class);
    }

    const emptySubclasses: readonly Function[] = Object.freeze([]);

    /** Returns the directly registered subclasses of a class. */
    export function getSubclasses<T extends Function>(_class: T): readonly T[] {
      return <T[]>(subclasses.get(_class) ?? emptySubclasses);
    }

    /** Returns the class and its descendants that satisfy the predicate. */
    export function filterSubclasses<T extends Function>(_class: T, _predicate: (_class: T) => boolean, _out: T[] = []): T[] {
      if (_predicate(_class))
        _out.push(_class);

      for (const subclass of getSubclasses(_class))
        filterSubclasses(subclass, _predicate, _out);

      return _out;
    }

    /** Returns whether any registered descendant class satisfies the predicate. */
    export function someSubclass<T extends Function>(_class: T, _predicate: (_subclass: T) => boolean): boolean {
      for (const subclass of getSubclasses(_class))
        if (_predicate(subclass) || someSubclass(subclass, _predicate))
          return true;

      return false;
    }
  }
}
