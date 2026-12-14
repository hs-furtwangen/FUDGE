namespace FudgeCore {
  export abstract class ShaderGouraudTexturedSkin extends Shader {

    public static define: string[] = [
      "GOURAUD",
      "TEXTURE",
      "SKIN"
    ];

    public static getCoat(): typeof Coat { return CoatRemissiveTextured; }
  }
}