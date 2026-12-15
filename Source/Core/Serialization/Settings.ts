namespace FudgeCore {

  /**
   * A map-like collection to store and access configuration variables.
   * 
   * Keys use slash-delimited paths (e.g. `"key/x/y"`) to represent hierarchical relationships.
   * 
   * The user interface (editor) displays paths as a sectioned hierarchy.
   * 
   * - Use {@link get}/{@link set}/{@link has} to access existing settings.
   * - Use {@link define} to register new settings.
   */
  export class Settings extends Mutable implements Serializable {
    [key: string]: General;

    #settings: Record<string, General> = {};
    #descriptors: MetaPropertyDescriptors = {};

    /**
     * Define a new setting.
     * @param _defaultValue the (initial) value to which the property can be reset to.
     */
    public define<T extends B, B extends PropertyDefaultValue>(_key: string, _defaultValue: T, _type: abstract new (...args: General[]) => B, _options?: { clearable?: boolean }): void;
    public define<T extends Number | String, E extends Record<keyof E, T>>(_key: string, _defaultValue: T, _type: E, _options?: { clearable?: boolean }): void;
    public define(_key: string, _defaultValue: PropertyDefaultValue, _type: Function | Record<string, unknown>, _options?: { clearable?: boolean; valueType?: Function | Record<string, unknown> }): void {
      if (_key in this.#settings)
        throw new Error(`The project setting "${_key}" is already defined.`);

      const descriptor: MetaPropertyDescriptor = this.#descriptors[_key] = Metadata.createPropertyDescriptor(_type, _options?.valueType);
      descriptor.defaultValue = clone(_defaultValue);
      descriptor.clearable = !!_options?.clearable;

      this.#settings[_key] = _defaultValue;

      Object.defineProperty(this, _key, {
        enumerable: true,
        configurable: false,
        get: () => this.get(_key),
        set: (_value: General) => this.set(_key, _value)
      });
    }

    /**
     * Set an existing setting to the given value.
     */
    public set(_key: string, _value: General): void {
      if (!this.has(_key))
        throw new Error(`The project setting "${_key}" does not exist.`);

      const value: General = this.#settings[_key];
      this.#settings[_key] = _value;
      if (value !== _value)
        RecyclableEvent.dispatchTo(this, EVENT.SETTINGS_CHANGED);
    }

    /**
     * Get the value of the given setting.
     */
    public get<T extends General>(_key: string): T {
      return <T>this.#settings[_key];
    }

    /**
     * Returns a boolean indicating whether the specified setting exists or not.
     */
    public has(_key: string): boolean {
      return _key in this.#settings;
    }

    /**
     * Reset all settings to their default values.
     */
    public reset(): void {
      const descriptors: MetaPropertyDescriptors = getPropertyDescriptors(this);

      for (const key in descriptors)
        this.#settings[key] = clone(descriptors[key].defaultValue);
    }

    /**
     * Loads the settings from the given url.
     */
    public async load(_url: RequestInfo): Promise<Settings> {
      const response: Response = await fetch(_url);
      const content: string = await response.text();
      const serialization: Serialization = Serializer.parse(content);

      return <Promise<Settings>>this.deserialize(serialization);
    }

    public getPropertyDescriptors(): MetaPropertyDescriptors {
      return this.#descriptors;
    }

    public getMutableKeys(): Iterable<string> {
      return Object.keys(this.#settings);
    }

    public getSerializableKeys(): Iterable<string> {
      return this.getMutableKeys();
    }

    public serialize(): Serialization {
      return serializeDecorations(this);
    }

    public async deserialize(_serialization: Serialization): Promise<Serializable> {
      return deserializeDecorations(this, _serialization);
    }
  }
}