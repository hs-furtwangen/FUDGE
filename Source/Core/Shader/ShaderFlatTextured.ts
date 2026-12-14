namespace FudgeCore {
  @selectable()
  export abstract class ShaderFlatTextured extends Shader {

    public static define: string[] = [
      "FLAT",
      "TEXTURE",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissiveTextured; }
  }
}