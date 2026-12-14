namespace FudgeCore {
  export abstract class ShaderPhongTexturedSkin extends Shader {

    public static define: string[] = [
      "PHONG",
      "TEXTURE",
      "SKIN",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissiveTextured; }
  }
}