namespace FudgeCore {
  export abstract class ShaderFlatTexturedSkin extends Shader {

    public static define: string[] = [
      "FLAT",
      "TEXTURE",
      "SKIN",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissiveTextured; }
  }
}