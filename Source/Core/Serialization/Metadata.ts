namespace FudgeCore {
  // @ts-ignore - as of now we need to polyfill the symbol to make decorator metadata work, see https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html#decorator-metadata
  Symbol.metadata ??= Symbol("Symbol.metadata");

  /** A record of property keys and property descriptors of an object. */
  export type MetaPropertyDescriptors = Record<string, MetaPropertyDescriptor>;

  /** An object describing the configuration of a specific property. */
  export interface MetaPropertyDescriptor {
    /** The type of the property. */
    type: Function | Record<string, unknown>;

    /** The kind of the property. */
    kind: "primitive" | "collection" | "object" | "enum" | "function"; // TODO: this might be redundant, maybe a simple isFunction or isGlobal would suffice.

    /** Whether the property can be set to `undefined` via the editor. */
    clearable?: boolean;

    /** The order number of the property. See {@link order} decorator. */
    order?: number;

    /** The strategy used to serialize the property. See {@link serializeDecorations} and {@link deserializeDecorations}. */
    serializationStrategy?: PropertySerializationStrategy;

    /** The default value to which the property can be reset to. */
    defaultValue?: PropertyDefaultValue;

    /** Descriptor for a collection's key type (only relevant for `type` {@link Map}). */
    keyDescriptor?: MetaPropertyDescriptor;

    /** Descriptor for a collection's value type (only relevant for `type` {@link Array}, {@link Set} or {@link Map}). */
    valueDescriptor?: MetaPropertyDescriptor;

    /** Options for creation (constructors/factory functions). Use the {@link create} decorator to add create options. */
    getCreateOptions?: PropertyCreateOptionsGetter;

    /** Options for assignment (selectable values/instances). Use the {@link assign} decorator to add assign options. */
    getAssignOptions?: PropertyAssignOptionsGetter;
  }

  /**
   * Default values must be {@link CloneableValue}s.
   * Object values can implement {@link Comparable} to customize how the editor compares assigned values to default values.
   */
  export type PropertyDefaultValue = CloneableValue;

  /** The strategy used to serialize the property. */
  export type PropertySerializationStrategy = "primitive" | "serializable" | "resource" | "node" | "function" | "array";

  /**
   * A function that returns a record of available creation options for a property.
   * Each entry maps an option name to either a constructor or a factory function that can be used to create a value for the property.
   * @param this The instance that owns the property.
   * @param _key The property key for which creation options are requested.
   */
  export type PropertyCreateOptionsGetter<T = General, V = General> = (this: T, _key: string) => Record<string, (new () => V) | (() => V)>;

  /**
   * A function that returns a record of available assignment options for a property.
   * Each entry maps an option name to a value that can be assigned to the property.
   * @param this The instance that owns the property.
   * @param _key The property key for which assignment options are requested.
   */
  export type PropertyAssignOptionsGetter<T = General, V = General> = (this: T, _key: string) => Record<string, V>;

  /**
   * Metadata for classes or objects. Class metadata needs to be explicitly specified using decorators (e.g. {@link edit}).
   * @see {@link https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html#decorator-metadata | type script 5.2 feature "decorator metadata"} for additional information.
   */
  export interface Metadata {
    propertyDescriptors?: MetaPropertyDescriptors;

    /**
     * Keys of properties to be included in the objects {@link Mutator}.
     * Use the {@link edit} or {@link mutate} decorator to add keys to this list.
     */
    mutableKeys?: string[];

    /**
     * Keys of properties to be included in the objects {@link Serialization}.
     * Use the {@link edit} or {@link serialize} decorator to add keys to this list.
     */
    serializableKeys?: string[];

    /**
     * Whether instances of this class can be created from inside the editors property views.
     * Access through {@link getOwnMetadata} to avoid inspecting an inherited property.
     */
    creatable?: boolean;

    /**
     * Whether this class is offered as a select option for decorated function properties.
     * Access through {@link getOwnMetadata} to avoid inspecting an inherited property.
     */
    selectable?: boolean;
  }

  export namespace Metadata {
    const emptyMetadata: Readonly<Metadata> = Object.freeze({});

    /**
     * Retrieves the {@link Metadata} of an instance or class.
     * Includes inherited metadata; use {@link getOwnMetadata} to inspect only metadata defined directly on the instance or class.
     * If none is found, empty metadata is returned.
     */
    export function getMetadata(_from: Object): Readonly<Metadata> {
      return (<Function>_from)[Symbol.metadata] ?? _from.constructor?.[Symbol.metadata] ?? emptyMetadata;
    }

    const ownMetadataRegistry: WeakMap<Object, Metadata> = new WeakMap();

    /**
     * Retrieves the own {@link Metadata} of an instance or class. 
     * Exposes only {@link Object.hasOwn own properties} of the metadata object.
     * Use {@link getMetadata} to retrieve effective metadata, including inherited properties.
     */
    export function getOwnMetadata(_target: Object): Readonly<Metadata> {
      const ownMetadata: DecoratorMetadata = getOwnProperty(<General>_target, Symbol.metadata) ?? getOwnProperty(_target.constructor, Symbol.metadata);
      const ownMetadataProxy: Metadata = ensureOwnMetadata(ownMetadata);
      return ownMetadataProxy;
    }

    /**
     * Returns a cached proxy view on the given metadata object. The proxy exposes only {@link Object.hasOwn own properties} of the object.
     */
    export function ensureOwnMetadata(_metadata: Metadata): Readonly<Metadata> {
      if (!_metadata)
        return undefined;

      let metadata: Metadata = ownMetadataRegistry.get(_metadata);
      if (!metadata)
        ownMetadataRegistry.set(_metadata, metadata = new Proxy(_metadata, ownMetadataProxyHandler));

      return metadata;
    }

    const ownMetadataProxyHandler: ProxyHandler<Metadata> = {
      has(_target: Metadata, _property: keyof Metadata) {
        return Object.hasOwn(_target, _property);
      },
      get(_target: Metadata, _property: keyof Metadata) {
        return getOwnProperty(_target, _property);
      }
    };

    let defaultValueConstructors: Set<{ createDefaultInstance?(): General } & (abstract new (..._args: General[]) => General)>;

    /**
     * Returns an object describing the meta configuration of a specific property on a given object.
     */
    export function getPropertyDescriptor(_object: Object, _key: string): MetaPropertyDescriptor {
      return getPropertyDescriptors(_object)?.[_key];
    }

    /**
     * Returns all meta property descriptors of a given object.
     */
    export function getPropertyDescriptors(_from: Object): MetaPropertyDescriptors {
      return getMetadata(_from).propertyDescriptors;
    }

    /**
     * Define metadata on an object or class. Object metadata inherits from class metadata, which in turn inherits from its superclass metadata.
     */
    export function defineMetadata(_target: object): void {
      if (getOwnMetadata(_target))
        throw new Error(`Metadata already defined on object ${_target}`);

      if (typeof _target === "object" && _target != null)
        _target = _target.constructor;

      const superMetadata: Metadata = (<Function>_target)[Symbol.metadata] ?? null;
      const metadata: Metadata = Object.create(superMetadata);
      Object.defineProperty(_target, Symbol.metadata, { value: metadata, configurable: true });
    }

    /**
     * Checks whether the given target is marked as creatable in its {@link getOwnMetadata own metadata}.
     */
    export function isCreatable(_target: object): boolean {
      return getOwnMetadata(_target)?.creatable ?? false;
    }

    /**
     * Checks whether the given target is marked as selectable in its {@link getOwnMetadata own metadata}.
     */
    export function isSelectable(_target: object): boolean {
      return getOwnMetadata(_target)?.selectable ?? false;
    }

    /**
     * Capture all pending default property values for registered classes and clear the registration list.
     */
    export function updatePropertyDefaultValues(): void {
      if (!defaultValueConstructors)
        return;

      for (const constructor of defaultValueConstructors)
        capturePropertyDefaultValues(constructor);

      defaultValueConstructors.clear();
    }

    /**
     * Register a class for property default value capture. 
     */
    export function registerPropertyDefaultValueCapture(_value: abstract new (...args: General[]) => General): void {
      defaultValueConstructors ??= new Set();
      defaultValueConstructors.add(_value);
    }

    /**
     * Capture the {@link MetaPropertyDescriptor.defaultValue property default values} of the given class and store them in the metadata. A temporary instance of the class is created during the process. 
     * 
     * Pass an instance creation function or implement it on the constructor to customize the default instance creation and to avoid constructor side effects, 
     * such as automatic resource registration, that would prevent the temporary instance from being garbage collected after use.
     */
    export function capturePropertyDefaultValues(_constructor: { createDefaultInstance?(): General } & (abstract new (...args: General[]) => General), _createDefaultInstance?: () => General): void {
      if (!getOwnMetadata(_constructor))
        defineMetadata(_constructor); // extend metadata

      let instance: General;

      if (_createDefaultInstance)
        instance = _createDefaultInstance();
      else if (_constructor.createDefaultInstance)
        instance = _constructor.createDefaultInstance();
      else
        instance = new (<new (...args: General[]) => General>_constructor)();

      const metadata: Metadata = getMetadata(_constructor);
      const descriptors: MetaPropertyDescriptors = ensurePropertyDescriptors(metadata);
      for (const key of metadata.mutableKeys) {
        const descriptor: MetaPropertyDescriptor = ensurePropertyDescriptor(descriptors, key);
        descriptor.defaultValue = clone(instance[key]);
      }
    }

    /**
     * @internal Return the own meta property descriptors of a metadata object. Initializes them if unavailable.
     */
    export function ensurePropertyDescriptors(_metadata: Metadata): Readonly<MetaPropertyDescriptors> {
      let descriptors: MetaPropertyDescriptors = getOwnProperty(_metadata, "propertyDescriptors");
      if (!descriptors)
        _metadata.propertyDescriptors = descriptors = Object.create(_metadata.propertyDescriptors ?? null);

      return descriptors;
    }

    /**
     * @internal Return the own meta property descriptors of a metadata object. Initializes them if unavailable.
     */
    export function ensurePropertyDescriptor(_descriptors: MetaPropertyDescriptors, _key: string): Readonly<MetaPropertyDescriptor> {
      let descriptor: MetaPropertyDescriptor = getOwnProperty(_descriptors, _key);
      if (!descriptor)
        _descriptors[_key] = descriptor = Object.create(_descriptors[_key] ?? null);

      return descriptor;
    }

    /**
     * Return a new meta property descriptor.
     */
    export function createPropertyDescriptor(_typePrimary: Function | Record<string, unknown> | typeof Array, _typeSecondary?: Function | Record<string, unknown>, _function?: boolean): MetaPropertyDescriptor {
      const descriptor: MetaPropertyDescriptor = Object.create(null);
      descriptor.type = _typePrimary;

      switch (_typePrimary) {
        case Boolean: case Number: case String: case Object:
          descriptor.kind = "primitive";
          descriptor.serializationStrategy = "primitive";
          break;
        case Node:
          descriptor.serializationStrategy = "node";
          break;
        case Array:
          descriptor.serializationStrategy = "array";
        case Set:
        case Map:
          descriptor.kind = "collection";
          break;
        default:
          if (_function && !_typeSecondary) {
            descriptor.kind = "function";
            descriptor.serializationStrategy = "function";
          } else if (typeof _typePrimary == "object") {
            descriptor.kind = "enum";
            descriptor.serializationStrategy = "primitive";
          } else {
            descriptor.kind = "object";
            if (isSerializableResource(_typePrimary.prototype))
              descriptor.serializationStrategy = "resource";
            else if (isSerializable(_typePrimary.prototype))
              descriptor.serializationStrategy = "serializable";
          }
          break;
      }

      if (_typeSecondary)
        descriptor.valueDescriptor = createPropertyDescriptor(_typeSecondary, undefined, _function);

      return descriptor;
    }
  }

  /** {@link ClassFieldDecoratorContext} or {@link ClassGetterDecoratorContext} or {@link ClassAccessorDecoratorContext} */
  export type ClassPropertyDecoratorContext<This = unknown, Value = unknown> = ClassFieldDecoratorContext<This, Value> | ClassGetterDecoratorContext<This, Value> | ClassAccessorDecoratorContext<This, Value>;

  /**
   * @internal Return the value of the own property of an object. If the property is inherited, or does not exist, return undefined. See {@link Object.hasOwn} for details.
   */
  export function getOwnProperty<T extends object, K extends keyof T>(_object: T, _ownKey: K): T[K] | undefined {
    if (Object.hasOwn(_object, _ownKey))
      return _object[_ownKey];

    return undefined;
  }

  /**
   * Gets the meta property descriptors exposed by the target object, falling back to its decorator metadata.
   */
  export function getPropertyDescriptors(_target: object): MetaPropertyDescriptors {
    return (<Mutable>_target).getPropertyDescriptors?.() ?? Metadata.getPropertyDescriptors(_target);
  }

  /**
   * Gets the meta property descriptor for a property exposed by the target object, falling back to its decorator metadata.
   */
  export function getPropertyDescriptor(_target: object, _key: string): MetaPropertyDescriptor {
    return (<Mutable>_target).getPropertyDescriptor?.(_key) ?? Metadata.getPropertyDescriptor(_target, _key);
  }

}