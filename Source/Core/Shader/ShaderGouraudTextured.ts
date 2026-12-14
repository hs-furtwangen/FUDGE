namespace FudgeCore {
  @selectable()
  export abstract class ShaderGouraudTextured extends Shader {

    public static define: string[] = [
      "GOURAUD",
      "TEXTURE"
    ];

    public static getCoat(): typeof Coat { return CoatRemissiveTextured; }
  }
}