namespace FudgeCore {
  @selectable()
  export abstract class ShaderPhongTextured extends Shader {

    public static define: string[] = [
      "PHONG",
      "TEXTURE",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissiveTextured; }
  }
}