namespace FudgeCore {
  /**
   * Decorator to mark properties of a class for decorator-based serialization:
   * 
   * - Primitives and enums will be serialized as is. 
   * - {@link Serializable}s will be serialized nested (via {@link Serializable.serialize}/{@link Serializable.deserialize}).
   * - {@link SerializableResource}s will be serialized as references to their resource ID in the {@link Project}, if registered, otherwise nested (as {@link Serializable}).
   * - {@link Node}s will be serialized as paths relative to the {@link Component} they are a property of.
   * 
   * To serialize a global reference to a function/constructor (e.g. typeof `_type`), use the {@link serializeFunction} decorator.
   * 
   * Decorated properties are serialized by calling {@link serializeDecorations} / {@link deserializeDecorations} on an instance.
   * For builtin classes like {@link Component}, this is done automatically when the {@link Serializable.serialize} / {@link Serializable.deserialize} method is called.
   * 
   * **Example:**
   * ```typescript
   * import f = FudgeCore;
   *
   * export class MyScript extends f.ComponentScript {
   *   public static readonly iSubclass: number = f.Component.registerSubclass(MyScript);
   * 
   *   @f.serialize(String) // serialize a string
   *   public info: string;
   *
   *   @f.serialize(f.Vector3) // serialize a vector
   *   public position: f.Vector3 = new f.Vector3(1, 2, 3);
   * 
   *   #size: number = 1;
   *
   *   @f.serialize(Number) // serialize a number
   *   public get size(): number {
   *     return this.#size;
   *   }
   * 
   *   public set size(_size: number) {
   *     this.#size = _size;
   *   }
   * }
   * ```
   * 
   * @author Jonas Plotzky, HFU, 2024-2025
   */
  // primitive type
  export function serialize<T extends String | Number | Boolean, P>(_type: abstract new (...args: General[]) => T): WrapperToPrimitve<T> extends P ? ((_value: unknown, _context: ClassPropertyDecoratorContext<object, P>) => void) : never;
  // primitive type array
  export function serialize<T extends String | Number | Boolean, P>(_collectionType: typeof Array, _valueType: abstract new (...args: General[]) => T): WrapperToPrimitve<T> extends P ? ((_value: unknown, _context: ClassPropertyDecoratorContext<object, Array<P> | ArrayLike<P> | Iterable<P>>) => void) : never;

  // object type
  export function serialize<T extends P, P>(_type: abstract new (...args: General[]) => T): (_value: unknown, _context: ClassPropertyDecoratorContext<object, P>) => void;
  // object type array
  export function serialize<T extends P, P>(_collectionType: typeof Array, _valueType: abstract new (...args: General[]) => T): (_value: unknown, _context: ClassPropertyDecoratorContext<object, Array<P> | ArrayLike<P> | Iterable<P>>) => void;

  // enum type
  export function serialize<E extends Record<keyof E, P>, P extends Number | String>(_type: E): (_value: unknown, _context: ClassPropertyDecoratorContext<object, P>) => void;
  // enum type array
  export function serialize<E extends Record<keyof E, P>, P extends Number | String>(_collectionType: typeof Array, _valueType: E): (_value: unknown, _context: ClassPropertyDecoratorContext<object, Array<P> | ArrayLike<P> | Iterable<P>>) => void;

  // reject untyped array
  export function serialize(_type: typeof Array): never;

  export function serialize(_typePrimary: General, _typeSecondary?: General): (_value: unknown, _context: ClassPropertyDecoratorContext<General, General>) => void {
    return serializeFactory(_typePrimary, _typeSecondary, false);
  }

  /**
   * Decorator to mark function properties (typeof `_type`) of a {@link Serializable} for serialization.
   * See {@link serialize} decorator for additional information.
   *
   * **Example**:
   * ```typescript
   * import f = FudgeCore;
   * import serializeFunction = f.serializeFunction;
   *
   * export class SomeClass { }
   *
   * export function someFunction(): void { }
   *
   * export class SomeScript extends f.ComponentScript {
   *   @serializeFunction(SomeClass)
   *   public someClass: typeof SomeClass;
   *
   *   @serializeFunction(someFunction)
   *   public someFunction: typeof someFunction;
   * }
   * ```
   * 
   * @author Jonas Plotzky, HFU, 2025
   */
  export function serializeFunction<T extends Function>(_type: T): (_value: unknown, _context: ClassPropertyDecoratorContext<object, T>) => void;
  export function serializeFunction<T extends Function>(_collectionType: typeof Array, _valueType: T): (_value: unknown, _context: ClassPropertyDecoratorContext<object, T[]>) => void;

  // reject untyped array
  export function serializeFunction(_type: typeof Array): never;

  export function serializeFunction(_typePrimary: General, _typeSecondary?: General): (_value: unknown, _context: ClassPropertyDecoratorContext) => void {
    return serializeFactory(_typePrimary, _typeSecondary, true);
  }

  /**
   * @internal
   */
  export function serializeFactory(_typePrimary: Function | Record<string, unknown> | typeof Array, _typeSecondary?: Function | Record<string, unknown>, _function?: boolean): (_value: unknown, _context: ClassPropertyDecoratorContext) => void {
    return (_value, _context) => { // could cache the decorator function for each class
      if (_context.static || _context.private)
        throw new Error("@serialize decorator can only serialize public instance members.");

      const key: PropertyKey = _context.name;
      if (typeof key === "symbol")
        throw new Error("@serialize decorator can't serialize symbol-named properties");

      const metadata: Metadata = _context.metadata;

      const descriptors: MetaPropertyDescriptors = Metadata.ensurePropertyDescriptors(metadata);
      descriptors[key] ??= Metadata.createPropertyDescriptor(_typePrimary, _typeSecondary, _function);

      const keys: string[] = getOwnProperty(metadata, "serializableKeys") ?? (metadata.serializableKeys = metadata.serializableKeys ? [...metadata.serializableKeys] : []);
      keys.push(key);
    };

  }

  /**
   * Serialize the {@link serialize decorated properties} of an instance into a {@link Serialization} object.
   */
  export function serializeDecorations(_instance: object, _serialization: Serialization = {}): Serialization {
    const descriptors: MetaPropertyDescriptors = getPropertyDescriptors(_instance);

    for (const key of getSerializableKeys(_instance))
      _serialization[key] = serializeProperty(_instance, key, descriptors[key]);

    return _serialization;
  };


  function serializeProperty(_instance: object, _key: string | number, _descriptor: MetaPropertyDescriptor, _root: object = _instance): General {
    const value: unknown = Reflect.get(_instance, _key);
    if (value == null)
      return value;

    switch (_descriptor.serializationStrategy) {
      case "primitive":
        return value;
      case "resource":
        const idResource: string = (<SerializableResource>value).idResource;
        if (Project.hasResource(idResource))
          return idResource;
      // if resource is not registered serialize nested
      case "serializable":
        if (value.constructor == _descriptor.type) // compact serialization if non polymorphic
          return (<Serializable>value).serialize();
        else
          return Serializer.serializeFlat(<Serializable>value);
      case "node":
        return Node.PATH_FROM_TO(<Component>_root, <Node>value);
      case "function":
        return Serializer.serializeFunction(<Function>value);
      case "array":
        const valueDescriptor: MetaPropertyDescriptor = _descriptor.valueDescriptor;
        const serializations: Serialization[] = new Array((<Array<unknown>>value).length);
        for (let i: number = 0; i < serializations.length; i++)
          serializations[i] = serializeProperty((<Array<object>>value), i, valueDescriptor, _root);
        return serializations;
    }
  };

  /**
   * Deserialize the {@link serialize decorated properties} of an instance from a {@link Serialization} object.
   */
  export async function deserializeDecorations<T extends object>(_instance: T, _serialization: Serialization): Promise<T> {
    const descriptors: MetaPropertyDescriptors = getPropertyDescriptors(_instance)

    for (const key of getSerializableKeys(_instance)) {
      const value: General = deserializeProperty(_instance, _serialization, key, descriptors[key]);
      if (value == null)
        continue;
      else if (value.constructor == Promise)
        (<General>_instance)[key] = await value;
      else
        (<General>_instance)[key] = value;
    }

    return _instance;
  };

  function deserializeProperty(_instance: object, _serialization: Serialization = {}, _key: string | number, _descriptor: MetaPropertyDescriptor): General | Promise<General> {
    let value: General = _serialization[_key];
    if (value == null)
      return value;

    switch (_descriptor.serializationStrategy) {
      case "primitive":
        return value;
      case "resource":
        if (typeof value == "string")
          return Project.resources[value] ?? Project.getResource(value);
      // if resource is not serialized as id go into nested deserialization
      case "serializable":
        let serializable: Promise<Serializable> | Serializable;
        if (typeof value == "object" && "@type" in value) {
          serializable = Serializer.deserializeFlat(value);
        } else {
          serializable = <Serializable>Reflect.get(_instance, _key) ?? new (<new () => Serializable>_descriptor.type)(); // try to get existing, otherwise create new
          serializable = serializable.deserialize(value);
        }

        return serializable;
      case "function":
        return Serializer.deserializeFunction(value);
      case "node":
        deserializeNode(<Component>_instance, value).then(_node => (<General>_instance)[_key] = _node); // node is assigned after it is resolved
        break;
      case "array":
        const valueDescriptor: MetaPropertyDescriptor = _descriptor.valueDescriptor;
        const serializables: General[] = new Array(value.length);
        switch (valueDescriptor.serializationStrategy) {
          case "node":
            for (let i: number = 0; i < value.length; i++)
              serializables[i] = deserializeNode(<Component>_instance, value[i]);

            Promise.all(serializables).then(_nodes => (<General>_instance)[_key] = _nodes); // array of nodes is assigned after all nodes are resolved
            break;
          default:
            for (let i: number = 0; i < value.length; i++)
              serializables[i] = deserializeProperty(serializables, value, i, valueDescriptor);

            return Promise.all(serializables);
        }
        break;
    }

    return null;
  }

  function deserializeNode(_component: Component, _path: string): Promise<Node> {
    const { promise, resolve } = Promise.withResolvers<Node>();
    // const hndNodeDeserialized: EventListenerUnified = () => {
    //   const node: Node = _component.node;

    //   const hndGraphDeserialized: EventListenerUnified = (_event: Event) => {
    //     resolve(Node.FIND(_component, _path));

    //     node.removeEventListener(EVENT.GRAPH_DESERIALIZED, hndGraphDeserialized, true);
    //     node.removeEventListener(EVENT.GRAPH_INSTANTIATED, hndGraphDeserialized, true);
    //   };

    //   node.addEventListener(EVENT.GRAPH_DESERIALIZED, hndGraphDeserialized, true);
    //   node.addEventListener(EVENT.GRAPH_INSTANTIATED, hndGraphDeserialized, true);

    //   _component.removeEventListener(EVENT.NODE_DESERIALIZED, hndNodeDeserialized);
    // };

    // _component.addEventListener(EVENT.NODE_DESERIALIZED, hndNodeDeserialized);

    const hndNodeDeserialized: EventListenerUnified = () => {
      const node: Node = _component.node;

      // try to resolve on node deserialized, only works for descendants
      const target: Node = Node.FIND(_component, _path);
      if (target) {
        resolve(target);
      } else {
        // try to resolve on node append, only works if target is available
        const hndChildAppend: EventListenerUnified = () => {
          const target: Node = Node.FIND(_component, _path);
          if (target) {
            resolve(target);
          } else {
            // try to resolve on graph deserialized
            const hndGraphDeserialized: EventListenerUnified = (_event: Event) => {
              const target: Node = Node.FIND(_component, _path);
              if (target)
                resolve(target);
              else
                Debug.error(`Could not resolve node path "${_path}" for component "${_component.constructor.name}".`, _component);

              node.removeEventListener(EVENT.GRAPH_DESERIALIZED, hndGraphDeserialized, true);
              node.removeEventListener(EVENT.GRAPH_INSTANTIATED, hndGraphDeserialized, true);
            };

            node.addEventListener(EVENT.GRAPH_DESERIALIZED, hndGraphDeserialized, true);
            node.addEventListener(EVENT.GRAPH_INSTANTIATED, hndGraphDeserialized, true);
          }

          node.removeEventListener(EVENT.CHILD_APPEND, hndChildAppend);
        };

        node.addEventListener(EVENT.CHILD_APPEND, hndChildAppend);
      }

      _component.removeEventListener(EVENT.NODE_DESERIALIZED, hndNodeDeserialized);
    };

    _component.addEventListener(EVENT.NODE_DESERIALIZED, hndNodeDeserialized);

    return promise;
  }
}
