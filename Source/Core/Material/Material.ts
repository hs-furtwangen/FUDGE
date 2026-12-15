namespace FudgeCore {

  /**
   * Determines how a {@link Material} is composited with the previously rendered pixels.
   * Alpha clipping is controlled separately through {@link Coat.alphaClip}.
   */
  export enum BLEND_MODE {
    /** Replaces the destination color without blending. */
    OPAQUE,
    /** Blends the source color over the destination color based on source alpha. */
    ALPHA,
    /** Adds the source color to the destination color. */
    ADD,
    /** Subtracts the source color from the destination color. */
    SUBTRACT,
    /** Multiplies the source color by the destination color. */
    MULTIPLY
  }

  function getCoatCreateOptions(this: Material): Record<string, new () => Coat> {
    const coatType: new () => Coat = this.shader.getCoat();
    return { [coatType.name]: coatType };
  }

  /**
   * Baseclass for materials. Combines a {@link Shader} with a compatible {@link Coat}
   * @author Jirka Dell'Oro-Friedl, HFU, 2019 | Jonas Plotzky, HFU, 2025
   */
  @creatable()
  @editable()
  export class Material extends Mutable implements SerializableResource {
    public timestampUpdate: number = 0;

    @order(0)
    @edit(String)
    public name: string;

    @order(1)
    @edit(String)
    public idResource: string;

    @order(3)
    @edit(BLEND_MODE)
    public blendMode: BLEND_MODE;

    #coat: Coat;
    #shader: typeof Shader;

    public constructor(_name: string = Material.name, _shader?: typeof Shader, _coat?: Coat, _blendMode: BLEND_MODE = BLEND_MODE.OPAQUE) {
      super();
      this.name = _name;
      this.#shader = _shader;
      this.blendMode = _blendMode;
      if (_shader) {
        if (_coat)
          this.coat = _coat;
        else
          this.coat = this.createCoatMatchingShader();
      }

      Project.register(this);
    }


    /**
     * - get: Returns the {@link Shader} referenced by this material.
     */
    @order(4)
    @editFunction(Shader)
    public get shader(): typeof Shader {
      return this.#shader;
    }

    /**
     * - set: Changes the materials reference to the given {@link Shader}, creates and references a new compatible {@link Coat} instance  
     * and mutates the new coat to preserve matching properties.
     */
    public set shader(_shader: typeof Shader) {
      this.#shader = _shader;

      if (this.coat?.constructor == _shader?.getCoat())
        return;

      const coat: Coat = this.createCoatMatchingShader();
      const mutator: Mutator = this.coat?.getMutator();
      if (coat && mutator)
        coat.mutate(mutator);
      this.coat = coat;
    }

    /**
     * - get: Returns the currently referenced {@link Coat} instance.
     */
    @order(5)
    @create(getCoatCreateOptions)
    @edit(Coat)
    public get coat(): Coat {
      return this.#coat;
    }

    /**
     * - set: Makes this material reference the given {@link Coat} if it is compatible with the referenced {@link Shader}.
     */
    public set coat(_coat: Coat) {
      if (_coat && this.shader)
        if (_coat.constructor != this.shader.getCoat())
          if (_coat instanceof this.shader.getCoat())
            Debug.fudge("Coat is extension of Coat required by shader");
          else
            throw (new Error("Shader and coat don't match"));

      this.#coat = _coat;
    }

    public get isResource(): true {
      return true;
    }

    /**
     * Creates a new {@link Coat} instance that is valid for the {@link Shader} referenced by this material.
     */
    public createCoatMatchingShader(): Coat {
      let coat: Coat = this.shader ? new (this.shader.getCoat())() : undefined;
      return coat;
    }

    /**
     * Changes the materials reference to the given {@link Shader}, creates and references a new {@link Coat} instance  
     * and mutates the new coat to preserve matching properties.
     * @deprecated use {@link shader} setter
     */
    public setShader(_shader: typeof Shader): void {
      this.shader = _shader;
    }

    /**
     * Returns the {@link Shader} referenced by this material
     * @deprecated use {@link shader} getter
     */
    public getShader(): typeof Shader {
      return this.shader;
    }

    public serialize(): Serialization {
      return serializeDecorations(this);
    }

    public async deserialize(_serialization: Serialization): Promise<Serializable> {
      return deserializeDecorations(this, _serialization);
    }
  }
}
