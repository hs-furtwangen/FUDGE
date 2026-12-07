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
  export type PropertySerializationStrategy = "primitive" | "serializable" | "resource" | "node" | "function" | "primitiveArray" | "serializableArray" | "resourceArray" | "nodeArray" | "functionArray";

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
  }

  export namespace Metadata {
    const emptyMetadata: Readonly<Metadata> = Object.freeze({});

    /**
     * Retrieves the {@link Metadata} of an instance or class. Instance metadata takes precedence over class metadata.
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
     * Define a property of an object as mutable within its metadata.
     */
    export function setMutable(_metadata: Metadata, _key: string, _typePrimary: Function | Record<string, unknown> | typeof Array, _typeSecondary?: Function | Record<string, unknown>, _function?: boolean): void {
      const descriptors: MetaPropertyDescriptors = ensurePropertyDescriptors(_metadata);
      descriptors[_key] ??= createPropertyDescriptor(_typePrimary, _typeSecondary, _function);

      const keys: string[] = getOwnProperty(_metadata, "mutableKeys") ?? (_metadata.mutableKeys = _metadata.mutableKeys ? [..._metadata.mutableKeys] : []);
      keys.push(_key);
    }

    /**
     * Define a property of an object as serializable within its metadata.
     */
    export function setSerializable(_metadata: Metadata, _key: string, _typePrimary: Function | Record<string, unknown> | typeof Array, _typeSecondary?: Function | Record<string, unknown>, _function?: boolean): void {
      const descriptors: MetaPropertyDescriptors = ensurePropertyDescriptors(_metadata);
      const descriptor: MetaPropertyDescriptor = descriptors[_key] ??= createPropertyDescriptor(_typePrimary, _typeSecondary, _function);

      // determine serialization strategy
      let strategy: PropertySerializationStrategy;

      const type: Function | Record<string, unknown> = _typeSecondary ?? _typePrimary;
      switch (type) {
        case Boolean: case Number: case String: case Object:
          strategy = "primitive";
          break;
        case Node:
          strategy = "node";
          break;
        default:
          if (_function)
            strategy = "function";
          else if (isSerializableResource(type.prototype))
            strategy = "resource";
          else if (isSerializable(type.prototype))
            strategy = "serializable";
          else if (typeof type == "object")
            strategy = "primitive";
          break;
      }

      if (_typeSecondary)
        strategy += _typePrimary.name;

      if (!strategy)
        return;

      descriptor.serializationStrategy = strategy;

      const keys: string[] = getOwnProperty(_metadata, "serializableKeys") ?? (_metadata.serializableKeys = _metadata.serializableKeys ? [..._metadata.serializableKeys] : []);
      keys.push(_key);
    }

    /**
     * Define a property of an object as mutable and serializable, and add meta configuration for it.
     */
    export function setEditable(_metadata: Metadata, _key: string, _typePrimary: Function | Record<string, unknown> | typeof Array, _typeSecondary?: Function | Record<string, unknown>, _function?: boolean): void {
      setMutable(_metadata, _key, _typePrimary, _typeSecondary, _function);
      setSerializable(_metadata, _key, _typePrimary, _typeSecondary, _function);
    }

    /**
     * Set a mutable property of an object as clearable, and add meta configuration for it.
     */
    export function setClearable(_metadata: Metadata, _key: string, _value: boolean): void {
      const descriptors: MetaPropertyDescriptors = Metadata.ensurePropertyDescriptors(_metadata);
      const descriptor: MetaPropertyDescriptor = descriptors[_key];
      if (!descriptor)
        throw new Error(`@clearable requires an existing meta property descriptor for property '${_key}'. Add @mutate/@edit before @clearable.`);

      descriptor.clearable = _value;
    }

    /**
     * Set the default value of a mutable property of an object, and add meta configuration for it.
     */
    export function setDefaultValue(_metadata: Metadata, _key: string, _value: PropertyDefaultValue): void {
      const descriptors: MetaPropertyDescriptors = Metadata.ensurePropertyDescriptors(_metadata);
      const descriptor: MetaPropertyDescriptor = Metadata.ensurePropertyDescriptor(descriptors, _key);
      if (!descriptor)
        throw new Error(`@reset requires an existing meta property descriptor for property '${_key}'. Add @mutate/@edit before @reset.`);

      descriptor.defaultValue = clone(_value);
    };

    /**
     * Set the order of a mutable property of an object, and add meta configuration. 
     */
    export function setOrder(_metadata: Metadata, _key: string, _value: number): void {
      const descriptors: MetaPropertyDescriptors = Metadata.ensurePropertyDescriptors(_metadata);
      const descriptor: MetaPropertyDescriptor = descriptors[_key];
      if (!descriptor)
        throw new Error(`@order requires an existing meta property descriptor for property '${_key}'. Add @mutate/@edit before @order.`);

      descriptor.order = _value;
    }

    /**
     * Checks whether the given target is marked as creatable in its {@link getOwnMetadata own metadata}.
     */
    export function isCreatable(_target: object): boolean {
      return getOwnMetadata(_target)?.creatable ?? false;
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
      for (const key of metadata.mutableKeys)
        Metadata.setDefaultValue(metadata, key, instance[key]);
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
        case Boolean: case Number: case String:
          descriptor.kind = "primitive";
          break;
        case Array: case Set: case Map:
          descriptor.kind = "collection";
          break;
        default:
          if (_function && !_typeSecondary)
            descriptor.kind = "function";
          else if (typeof _typePrimary == "object")
            descriptor.kind = "enum";
          else
            descriptor.kind = "object";
          break;
      }

      if (!_function && _typePrimary instanceof Function && ClassRegistry.someSubclass(_typePrimary, isCreatable))
        descriptor.getCreateOptions = getSubclassCreateOptions;

      let getAssignOptions: PropertyAssignOptionsGetter | undefined;
      if (_function && getOwnProperty(<General>_typePrimary, "subclasses"))
        getAssignOptions = getSubclassOptions;
      else if (_typePrimary === Node)
        getAssignOptions = getNodeOptions;
      else if (isSerializableResource(_typePrimary.prototype))
        getAssignOptions = getResourceOptions;

      if (getAssignOptions)
        descriptor.getAssignOptions = getAssignOptions;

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

  function getSubclassOptions(this: object, _key: string): Record<string, () => General> {
    const descriptor: MetaPropertyDescriptor = Metadata.getPropertyDescriptor(this, _key);
    const subclasses: Iterable<() => General> = getOwnProperty(<General>(descriptor.valueDescriptor?.type ?? descriptor.type), "subclasses");
    const options: Record<string, () => General> = {};
    for (const subclass of subclasses)
      options[subclass.name] = subclass;

    return options;
  }

  function getSubclassCreateOptions(this: object, _key: string): Record<string, () => General> {
    const descriptor: MetaPropertyDescriptor = Metadata.getPropertyDescriptor(this, _key);
    const type: Function | Record<string, unknown> = descriptor.valueDescriptor?.type ?? descriptor.type;
    const options: Record<string, () => General> = {};
    if (type instanceof Function) {
      const subclasses: Function[] = ClassRegistry.filterSubclasses(type, Metadata.isCreatable);
      for (const subclass of subclasses)
        options[subclass.name] = <() => General>subclass;
    }

    return options;
  }

  function getResourceOptions(this: object, _key: string): Record<string, SerializableResource> {
    let descriptor: MetaPropertyDescriptor = Metadata.getPropertyDescriptor(this, _key);
    if (descriptor.valueDescriptor)
      descriptor = descriptor.valueDescriptor;

    const resources: SerializableResource[] = Project.getResourcesByType(<abstract new () => unknown>(descriptor.type));
    const options: Record<string, SerializableResource> = {};
    for (const resource of resources)
      options[resource.name] = resource;

    return options;
  }

  function getNodeOptions(this: Component): Record<string, Node> {
    const root: Node = this.node.getAncestor();
    const options: Record<string, Node> = {};
    for (const node of root)
      options[node.name] = node;

    return options;
  }
}