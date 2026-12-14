namespace FudgeCore {
  @selectable()
  export abstract class ShaderLitTextured extends Shader {

    public static define: string[] = [
      "TEXTURE"
    ];

    public static getCoat(): typeof Coat { return CoatTextured; }
  }
}