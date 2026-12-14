namespace FudgeCore {
  export abstract class ShaderPhongTexturedNormalsSkin extends Shader {

    public static define: string[] = [
      "PHONG",
      "TEXTURE",
      "NORMALMAP",
      "SKIN",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissiveTexturedNormals; }
  }
}