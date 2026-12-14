// / <reference path="../Coat/Coat.ts"/>
namespace FudgeCore {

  /**
   * Static superclass for the representation of WebGl shaderprograms. 
   * @authors Jascha Karagöl, HFU, 2019 | Jirka Dell'Oro-Friedl, HFU, 2019
   */
  // TODO: define uniforms as layout and use those consistently in shaders
  @RenderInjectorShader.decorate
  export abstract class Shader {
    /** refers back to this class from any subclass e.g. in order to find compatible other resources*/
    public static readonly baseClass: typeof Shader = Shader;

    public static define: string[];

    public static program: WebGLProgram;
    public static uniforms: { [name: string]: WebGLUniformLocation };

    /** Get a list of all the subclasses derived from this class, that can be selected inside the editor. */
    public static get subclasses(): Array<typeof Shader> {
      return ClassRegistry.filterSubclasses(this, Metadata.isSelectable);
    }

    /** The type of coat that can be used with this shader to create a material */
    public static getCoat(): typeof Coat { return CoatColored; }
    /** Returns the vertex shader source code for the render engine */
    public static getVertexShaderSource(): string {
      return this.insertDefines(shaderSources["ShaderUniversal.vert"], this.define);
    }
    /** Returns the fragment shader source code for the render engine */
    public static getFragmentShaderSource(): string {
      return this.insertDefines(shaderSources["ShaderUniversal.frag"], this.define);
    }
    /** @internal Injected by {@link RenderInjectorShader}. Used by the render system. */
    public static deleteProgram(this: ShaderInterface): void {/* injected by decorator */ }
    /** @internal Injected by {@link RenderInjectorShader}. Used by the render system. */
    public static useProgram(this: ShaderInterface): void {/* injected by decorator */ }
    /** @internal Injected by {@link RenderInjectorShader}. Used by the render system. */ // TODO: maybe don't flag this as internal, so shaders can be precompiled in future FUDGE apps. Or create an API to precompile shaders, load textures etc.
    public static createProgram(this: ShaderInterface): void {/* injected by decorator */ }

    // replace the mandatory header of the shader with itself plus the definitions given
    protected static insertDefines(_shader: string, _defines: string[]): string {
      if (!_defines)
        return _shader;

      let code: string = "#version 300 es\n";
      for (let define of _defines)
        code += `#define ${define}\n`;

      return _shader.replace("#version 300 es", code);
    }
  }

  /** Interface to access data from a WebGl shaderprogram. */
  export type ShaderInterface = Omit<typeof Shader, "prototype" | "baseClass" | "subclasses" | "getCoat">;
}